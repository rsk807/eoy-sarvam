import { audioParts } from "@playcosi/api/text";

export type LineRect = { y: number; height: number };

export type ReaderLine = {
  index: number;
  paragraphIndex: number;
  text: string;
  /** Exact character offset in the chapter's joined paragraph stream. */
  start: number;
  end: number;
  isParagraphStart: boolean;
};

export const PRELOAD_LEAD_SECONDS = 10;
/** Strict caps so local reading history and bookmarks stay tiny (< 10 KB) on disk and in RAM. */
export const MAX_CHAPTER_PROGRESS = 30;
export const MAX_RECENTS = 12;
export const MAX_SAVED_BOOKS = 30;

export type RecentBookEntry = {
  id: number;
  title: string;
  author: string;
  genre: string;
  chapterId: string;
  chapter: string;
  chapters: number | null;
  chapterMinutes: number;
  done: number;
  minutes: number | null;
};

export type SavedBookmarkEntry = {
  bookId: number;
  title: string;
  author: string;
  genre: string;
  chapterId?: string | undefined;
  chapter?: string | undefined;
  line?: number | undefined;
};

/** Keeps a key-value map bounded to its newest `max` entries. */
export const putCapped = <Value>(
  map: Readonly<Record<string, Value>>,
  key: string,
  value: Value,
  max: number,
): Record<string, Value> => {
  const { [key]: _prev, ...rest } = map;
  const entries = Object.entries(rest);
  const trimmed = entries.length >= max ? Object.fromEntries(entries.slice(entries.length - max + 1)) : rest;
  return { ...trimmed, [key]: value };
};

/** Moves a book to the front of recent history and enforces the size cap. */
export const upsertRecent = (
  list: ReadonlyArray<RecentBookEntry>,
  entry: RecentBookEntry,
  max = MAX_RECENTS,
): Array<RecentBookEntry> => {
  const existing = list.find((item) => item.id === entry.id);
  const merged: RecentBookEntry = existing
    ? {
        ...existing,
        ...entry,
        genre: entry.genre !== "Book" ? entry.genre : existing.genre,
        chapters: entry.chapters ?? existing.chapters,
        minutes: entry.minutes ?? existing.minutes,
        done: Math.max(existing.done, entry.done),
      }
    : entry;
  return [merged, ...list.filter((item) => item.id !== entry.id)].slice(0, max);
};

/** Combines local recent reads with server Keep Reading books without duplicates. */
export const mergeRecentEntries = (
  local: ReadonlyArray<RecentBookEntry>,
  server: ReadonlyArray<RecentBookEntry>,
  max = MAX_RECENTS,
): Array<RecentBookEntry> => {
  const serverById = new Map(server.map((item) => [item.id, item]));
  const result: Array<RecentBookEntry> = [];
  const seen = new Set<number>();
  for (const item of local) {
    const remote = serverById.get(item.id);
    result.push(
      remote
        ? {
            ...remote,
            chapterId: item.chapterId,
            chapter: item.chapter || remote.chapter,
          }
        : item,
    );
    seen.add(item.id);
  }
  for (const item of server) {
    if (!seen.has(item.id)) {
      result.push(item);
      seen.add(item.id);
    }
  }
  return result.slice(0, max);
};

/** Toggles a manual bookmark on or off (capped to `max` books). */
export const toggleBookmarkEntry = (
  list: ReadonlyArray<SavedBookmarkEntry>,
  entry: SavedBookmarkEntry,
  max = MAX_SAVED_BOOKS,
): { next: Array<SavedBookmarkEntry>; saved: boolean } => {
  const exists = list.some((item) => item.bookId === entry.bookId);
  if (exists) {
    return { next: list.filter((item) => item.bookId !== entry.bookId), saved: false };
  }
  return { next: [entry, ...list].slice(0, max), saved: true };
};
/** How far down the user must scroll before silent-reading center highlight activates. */
const TOP_THRESHOLD = 80;
/** Slightly above vertical dead-center (Spotify lyrics sweet spot) so upcoming lines stay visible. */
const FOCUS_RATIO = 0.42;
const TALL_TOP_PADDING = 24;
const MAX_SEEK_RATIO = 0.98;
/** Target visual length (~1-2 lines on a phone) so long paragraphs still glide line by line. */
const MAX_LINE_CHARS = 110;
const MIN_CLAUSE_SPLIT = 45;
const MIN_FRAGMENT_CHARS = 24;
const MAX_MERGED_CHARS = 128;

const ABBREVIATIONS = /\b(?:Mr|Mrs|Ms|Dr|St|Prof|Sr|Jr|No|Vol|Ch|vs|etc|[A-Z])\.$/;
const SENTENCE_TERMINATOR = /[.!?।॥]["”’')\]»]*$/;
const CLAUSE_BREAKS = ["; ", ": ", "—", " – ", ", "];

type Piece = { text: string; offset: number };

const pushTrimmed = (pieces: Array<Piece>, source: string, from: number, to: number) => {
  let start = from;
  let end = to;
  while (start < end && /\s/.test(source[start] ?? "")) {
    start += 1;
  }
  while (end > start && /\s/.test(source[end - 1] ?? "")) {
    end -= 1;
  }
  if (end > start) {
    pieces.push({ text: source.slice(start, end), offset: start });
  }
};

const splitLongPiece = (piece: Piece): Array<Piece> => {
  if (piece.text.length <= MAX_LINE_CHARS) {
    return [piece];
  }
  const result: Array<Piece> = [];
  let cursor = 0;
  const raw = piece.text;
  while (raw.length - cursor > MAX_LINE_CHARS) {
    const window = raw.slice(cursor, cursor + MAX_LINE_CHARS);
    let cut = -1;
    for (const sep of CLAUSE_BREAKS) {
      const idx = window.lastIndexOf(sep);
      if (idx >= MIN_CLAUSE_SPLIT) {
        cut = Math.max(cut, idx + sep.length);
      }
    }
    if (cut === -1) {
      const space = window.lastIndexOf(" ");
      cut = space >= MIN_CLAUSE_SPLIT ? space + 1 : MAX_LINE_CHARS;
    }
    pushTrimmed(result, raw, cursor, cursor + cut);
    cursor += cut;
    while (cursor < raw.length && /\s/.test(raw[cursor] ?? "")) {
      cursor += 1;
    }
  }
  pushTrimmed(result, raw, cursor, raw.length);
  return result.map((part) => ({ text: part.text, offset: piece.offset + part.offset }));
};

const splitSegment = (segment: string, baseOffset: number): Array<Piece> => {
  const sentences: Array<Piece> = [];
  let start = 0;
  for (let i = 0; i < segment.length; i += 1) {
    const ch = segment[i];
    if (ch !== "." && ch !== "!" && ch !== "?" && ch !== "।" && ch !== "॥") {
      continue;
    }
    let end = i + 1;
    while (end < segment.length && /["”’')\]»]/.test(segment[end] ?? "")) {
      end += 1;
    }
    const next = segment[end];
    if (next !== undefined && !/\s/.test(next)) {
      continue;
    }
    const candidate = segment.slice(start, end).trimEnd();
    if (ch === "." && ABBREVIATIONS.test(candidate)) {
      continue;
    }
    if (SENTENCE_TERMINATOR.test(candidate)) {
      pushTrimmed(sentences, segment, start, end);
      start = end;
      i = end - 1;
    }
  }
  pushTrimmed(sentences, segment, start, segment.length);
  const split = sentences.flatMap(splitLongPiece);
  // Merge tiny fragments back into the previous line so short tags don't float alone.
  const merged: Array<Piece> = [];
  for (const piece of split) {
    const prev = merged.at(-1);
    if (
      prev &&
      piece.text.length < MIN_FRAGMENT_CHARS &&
      prev.text.length + 1 + piece.text.length <= MAX_MERGED_CHARS
    ) {
      const combinedEnd = piece.offset + piece.text.length;
      merged[merged.length - 1] = {
        text: segment.slice(prev.offset, combinedEnd).trim(),
        offset: prev.offset,
      };
    } else {
      merged.push(piece);
    }
  }
  return merged.map((piece) => ({ text: piece.text, offset: baseOffset + piece.offset }));
};

/** Splits paragraphs into short Spotify-style reading lines while preserving exact character offsets. */
export const buildReaderLines = (paragraphs: ReadonlyArray<string>): Array<ReaderLine> => {
  const lines: Array<ReaderLine> = [];
  let paraOffset = 0;
  for (let paragraphIndex = 0; paragraphIndex < paragraphs.length; paragraphIndex += 1) {
    const paragraph = paragraphs[paragraphIndex] ?? "";
    let segmentStart = 0;
    let firstInParagraph = true;
    const rawSegments: Array<{ text: string; offset: number }> = [];
    for (let i = 0; i <= paragraph.length; i += 1) {
      if (i === paragraph.length || paragraph[i] === "\n") {
        rawSegments.push({ text: paragraph.slice(segmentStart, i), offset: segmentStart });
        segmentStart = i + 1;
      }
    }
    for (const seg of rawSegments) {
      const pieces = splitSegment(seg.text, paraOffset + seg.offset);
      for (const piece of pieces) {
        lines.push({
          index: lines.length,
          paragraphIndex,
          text: piece.text,
          start: piece.offset,
          end: piece.offset + piece.text.length,
          isParagraphStart: firstInParagraph,
        });
        firstInParagraph = false;
      }
    }
    paraOffset += paragraph.length + 1;
  }
  return lines;
};

/** Natural TTS pacing weights so spokenLine stays tightly synced with Bulbul's pauses. */
const speechLength = (text: string) => {
  let weight = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "\n") {
      weight += 12;
    } else if (ch === "." || ch === "!" || ch === "?" || ch === "।" || ch === "॥") {
      weight += 8;
    } else if (ch === "," || ch === ";" || ch === ":" || ch === "—") {
      weight += 4;
    } else if (
      ch === '"' ||
      ch === "'" ||
      ch === "“" ||
      ch === "”" ||
      ch === "‘" ||
      ch === "’" ||
      ch === "(" ||
      ch === ")"
    ) {
      // Quotes and brackets are silent in speech.
      weight += 0;
    } else if (!/\s/.test(ch ?? "")) {
      weight += 1;
    } else {
      weight += 0.5;
    }
  }
  return weight;
};

export type AudioPartMap = {
  /** Cumulative end weight and line indices for each audio part, built once per chapter. */
  parts: Array<{
    totalWeight: number;
    entries: Array<{ index: number; startWeight: number; endWeight: number }>;
  }>;
  lineToPart: Map<number, number>;
};

/** Precomputes weighted line-to-audio mapping once per chapter so 150ms ticks do almost zero work. */
export const buildAudioPartMap = (
  lines: ReadonlyArray<ReaderLine>,
  paragraphs: ReadonlyArray<string>,
): AudioPartMap => {
  const texts = audioParts(paragraphs);
  const lineToPart = new Map<number, number>();
  const parts: AudioPartMap["parts"] = [];
  let partStart = 0;

  for (let partIndex = 0; partIndex < texts.length; partIndex += 1) {
    const partText = texts[partIndex] ?? "";
    const partEnd = partStart + partText.length;
    const inPart = lines.filter((line) => line.end > partStart && line.start < partEnd);
    let cursor = 0;
    const entries: Array<{ index: number; startWeight: number; endWeight: number }> = [];
    for (let idx = 0; idx < inPart.length; idx += 1) {
      const line = inPart[idx];
      if (!line) {
        continue;
      }
      const weight = Math.max(1, speechLength(line.text) + (idx > 0 && line.isParagraphStart ? 12 : 3));
      entries.push({ index: line.index, startWeight: cursor, endWeight: cursor + weight });
      if (!lineToPart.has(line.index)) {
        lineToPart.set(line.index, partIndex);
      }
      cursor += weight;
    }
    parts.push({ totalWeight: Math.max(1, cursor), entries });
    partStart = partEnd + 1;
  }

  return { parts, lineToPart };
};

/** Fast O(part lines) lookup of the spoken line from a precomputed `AudioPartMap`. */
export const spokenLineFromMap = (map: AudioPartMap, part: number, heard: number, fallbackLast: number) => {
  const bucket = map.parts[part];
  if (!bucket || bucket.entries.length === 0) {
    return fallbackLast;
  }
  const target = Math.max(0, Math.min(1, heard)) * bucket.totalWeight;
  for (const entry of bucket.entries) {
    if (target < entry.endWeight) {
      return entry.index;
    }
  }
  return bucket.entries.at(-1)?.index ?? fallbackLast;
};

/** Fast lookup of the target part and relative seek ratio from a precomputed `AudioPartMap`. */
export const seekTargetFromMap = (map: AudioPartMap, lineIndex: number) => {
  const part = map.lineToPart.get(lineIndex) ?? 0;
  const bucket = map.parts[part];
  if (!bucket || bucket.entries.length === 0) {
    return { part, ratio: 0 };
  }
  const found = bucket.entries.find((entry) => entry.index === lineIndex);
  const ratio = found ? Math.max(0, Math.min(MAX_SEEK_RATIO, found.startWeight / bucket.totalWeight)) : 0;
  return { part, ratio };
};

/** The reading line being spoken aloud for an audio part and progress ratio (0..1). */
export const spokenLine = (
  lines: ReadonlyArray<ReaderLine>,
  paragraphs: ReadonlyArray<string>,
  part: number,
  heard: number,
) => {
  if (lines.length === 0) {
    return -1;
  }
  return spokenLineFromMap(buildAudioPartMap(lines, paragraphs), part, heard, lines.length - 1);
};

/** The audio part that a reading line starts in. */
export const partWithLine = (
  lines: ReadonlyArray<ReaderLine>,
  paragraphs: ReadonlyArray<string>,
  lineIndex: number,
) => {
  const clamped = Math.max(0, Math.min(lines.length - 1, lineIndex));
  return buildAudioPartMap(lines, paragraphs).lineToPart.get(clamped) ?? 0;
};

/** Target audio part and relative seek ratio (0..0.98) for a double-tapped reading line. */
export const seekTargetForLine = (
  lines: ReadonlyArray<ReaderLine>,
  paragraphs: ReadonlyArray<string>,
  lineIndex: number,
) => {
  const clamped = Math.max(0, Math.min(lines.length - 1, lineIndex));
  return seekTargetFromMap(buildAudioPartMap(lines, paragraphs), clamped);
};

/** True when the next audio part should start preloading so playback never gaps. */
export const shouldPreloadNext = (
  part: number,
  parts: number,
  currentTime: number,
  duration: number,
  speed: number,
) => {
  if (part + 1 >= parts || duration <= 0 || speed <= 0) {
    return false;
  }
  const realRemaining = (duration - currentTime) / speed;
  return realRemaining <= PRELOAD_LEAD_SECONDS;
};

/** Reading line crossing the focal band during silent reading, undefined near the very top. */
export const centeredLine = (
  rects: Readonly<Record<number, LineRect>>,
  count: number,
  scrollY: number,
  viewportHeight: number,
) => {
  if (viewportHeight <= 0 || scrollY < TOP_THRESHOLD || count <= 0) {
    return undefined;
  }
  const focusY = scrollY + viewportHeight * FOCUS_RATIO;
  let best: number | undefined;
  let bestDistance = Infinity;
  for (let index = 0; index < count; index += 1) {
    const rect = rects[index];
    if (!rect) {
      continue;
    }
    if (focusY >= rect.y && focusY <= rect.y + rect.height) {
      return index;
    }
    const center = rect.y + rect.height / 2;
    const distance = Math.abs(focusY - center);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }
  return best;
};

/** Scroll offset that places a line on the Spotify-style focal band, or aligns its top if taller. */
export const scrollYForLine = (rect: LineRect, viewportHeight: number, contentHeight: number) => {
  const maxScroll = Math.max(0, contentHeight - viewportHeight);
  if (viewportHeight <= 0 || maxScroll === 0) {
    return 0;
  }
  const target =
    rect.height >= viewportHeight - TALL_TOP_PADDING * 2
      ? rect.y - TALL_TOP_PADDING
      : rect.y + rect.height / 2 - viewportHeight * FOCUS_RATIO;
  return Math.max(0, Math.min(maxScroll, target));
};

/** Direction for the floating jump-to-audio arrow, or undefined when the spoken line is in view. */
export const jumpDirectionFor = (
  rect: LineRect | undefined,
  scrollY: number,
  viewportHeight: number,
  following: boolean,
): "down" | "up" | undefined => {
  if (!rect || viewportHeight <= 0) {
    return undefined;
  }
  const top = rect.y;
  const bottom = rect.y + rect.height;
  if (bottom < scrollY + 24) {
    return "up";
  }
  if (top > scrollY + viewportHeight - 24) {
    return "down";
  }
  if (!following) {
    const focusY = scrollY + viewportHeight * FOCUS_RATIO;
    const rectCenter = top + rect.height / 2;
    if (Math.abs(rectCenter - focusY) > viewportHeight * 0.32) {
      return rectCenter > focusY ? "down" : "up";
    }
  }
  return undefined;
};
