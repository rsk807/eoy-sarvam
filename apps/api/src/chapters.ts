import { Parser } from "htmlparser2";

export type ChapterText = { title: string; paragraphs: Array<string>; words: number };

/** A chapter pays the same however long it is, so longer ones are split and very short ones are joined. */
const LONGEST = 2600;
const SHORTEST = 250;
/** Less than this under a heading is a title page or a divider, such as "Part One". */
const EMPTY = 40;

type Block = { level: number | undefined; text: string };
type Section = { title: string; paragraphs: Array<string>; words: number };

const BLOCKS = new Set(
  "address article blockquote body center dd div dl dt h1 h2 h3 h4 h5 h6 hr li ol p pre section ul".split(
    " ",
  ),
);
const HIDDEN_TAGS = new Set(["head", "script", "style", "table", "figcaption", "nav"]);
const HIDDEN_CLASS =
  /\b(pg-boilerplate|pagenum|pageno|caption|figcenter|fnanchor|footnotes?|toc|tnote|transnote|transcriber)\b/i;
const VERSE_CLASS = /\b(stanza|linegroup)\b/i;
const LINE_BREAK = "\u0001";

export const countWords = (paragraphs: ReadonlyArray<string>) =>
  paragraphs.join(" ").split(/\s+/).filter(Boolean).length;

const tidyText = (raw: string) =>
  raw
    .replaceAll(/\[(\d+|illustration[^\]]*)\]|\{[ivxlc\d]+\}/gi, "")
    .replaceAll(/\s+/g, " ")
    .split(LINE_BREAK)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");

/** The headings and paragraphs of a page, without page numbers, captions, footnotes and the licence. */
const readBlocks = (html: string) => {
  const blocks: Array<Block> = [];
  let buffer = "";
  let level: number | undefined;
  let hidden = 0;
  let verse = 0;
  let pre = 0;

  const flush = () => {
    const text = tidyText(buffer);
    if (level !== undefined || /\w/.test(text)) {
      blocks.push({ level, text });
    }
    buffer = "";
  };

  const parser = new Parser({
    onopentag: (tag, { class: classes = "", id = "", alt = "" }) => {
      if (
        hidden > 0 ||
        HIDDEN_TAGS.has(tag) ||
        HIDDEN_CLASS.test(classes) ||
        /^pg-(header|footer)$/.test(id)
      ) {
        hidden += 1;
        return;
      }
      if (verse > 0 || VERSE_CLASS.test(classes)) {
        if (verse === 0) {
          flush();
        }
        verse += 1;
        buffer += BLOCKS.has(tag) ? LINE_BREAK : "";
      } else if (BLOCKS.has(tag)) {
        flush();
        level = /^h[1-6]$/.test(tag) ? Number(tag[1]) : undefined;
      }
      if (tag === "pre") {
        pre += 1;
      } else if (tag === "br") {
        buffer += LINE_BREAK;
      } else if (tag === "img" && /^[A-Z]$/.test(alt)) {
        // A decorated first letter.
        buffer += alt;
      }
    },
    ontext: (text) => {
      if (hidden === 0) {
        buffer += pre > 0 ? text.replaceAll("\n", LINE_BREAK) : text;
      }
    },
    onclosetag: (tag) => {
      if (hidden > 0) {
        hidden -= 1;
        return;
      }
      if (tag === "pre") {
        pre -= 1;
      }
      if (verse > 0) {
        verse -= 1;
        if (verse === 0) {
          flush();
        }
      } else if (BLOCKS.has(tag)) {
        flush();
        level = undefined;
      }
    },
  });
  parser.write(html);
  parser.end();
  flush();
  return blocks;
};

/** Up to 399, and never the single letters C, D and M, which start ordinary words. */
const ROMAN = "(?=[ivxl]|c[ivxlc])c{0,3}(?:x[cl]|l?x{0,3})(?:i[xv]|v?i{0,3})";
const isRoman = new RegExp(`^${ROMAN}$`, "i");
const NAMED = /^(?:chapter|chap|letter|book|part|act|scene|canto|stave|section|volume|prologue)\b/i;
/** Titles such as "IV. The Garden", "12" and "The Second Book". */
const NUMBERED = new RegExp(
  `${NAMED.source}|^(?:${ROMAN}|\\d+)(?:[.:)\\s—–-]|$)|\\b(?:book|act|chapter|part)$`,
  "i",
);
/** A title that is only a number, so a second line is needed to name it. */
const BARE = new RegExp(
  `^(?:(?:chapter|letter|book|part|act|scene|stave)\\s+)?(?:${ROMAN}|\\d+|\\p{L}+)$`,
  "iu",
);
const isBare = (title: string) => BARE.test(title) && NUMBERED.test(title);
const EXTRAS =
  /^(the )?(full )?(contents|table of|list of|illustrations?|index|footnotes?|end-?notes?|notes?|a note on|glossary|bibliography|appendi|preface|foreword|introduct|dedicat|transcriber|translator|editor|publisher|advertis|copyright|project gutenberg|author.?s|errata|etymology|extracts|persons|characters|dramatis|scenes? of)/i;

const SMALL_WORDS = new Set("a an and at by for from in into of on or the to with".split(" "));

/** Turns shouted titles into ordinary ones. */
const soften = (title: string) =>
  title.replaceAll(/\p{L}+(?:[’']\p{L}+)*/gu, (word, offset: number) => {
    const before = title.slice(0, offset);
    if (isRoman.test(word) && (word.length > 1 || /^(\p{L}+ )?$/u.test(before))) {
      return word.toUpperCase();
    }
    const lower = word.toLowerCase();
    // As in "the 16th".
    if (/\d$/.test(before) || (/[^.:—!?“"] $/.test(before) && SMALL_WORDS.has(lower))) {
      return lower;
    }
    return lower.replaceAll(/^\p{L}([’']\p{L}(?=\p{L}{2}))?/gu, (start) => start.toUpperCase());
  });

const tidyTitle = (raw: string) => {
  const title = raw
    // Illustrated books put a picture's caption in front of the chapter's name.
    .replace(/^[^]+?(?=\bCHAPTER [IVXLC\d]+\b)/, "")
    .replace(/^by\b.*/i, "")
    .replace(/^(.+?)[.:]?\n/, (line, first: string) => (isBare(first) ? `${first}. ` : line))
    .replaceAll(/\s+/g, " ")
    .replace(/[.:,;\s—–-]+$/, "");
  const capitals = title.match(/\p{Lu}/gu)?.length ?? 0;
  const small = title.match(/\p{Ll}/gu)?.length ?? 0;
  return (capitals > small ? soften(title) : title).replace(NAMED, (word) => soften(word));
};

const splitAt = (blocks: ReadonlyArray<Block>, deepest: number) => {
  const sections: Array<Section> = [{ title: "", paragraphs: [], words: 0 }];
  let parent = "";
  for (const { level, text } of blocks) {
    const current = sections.at(-1);
    if (level !== undefined && level <= deepest) {
      if (!/\w/.test(text)) {
        // Only a picture. In front of the first chapter it can be all that separates a preface.
        if (!NUMBERED.test(current?.title ?? "")) {
          sections.push({ title: "", paragraphs: [], words: 0 });
        }
        continue;
      }
      const title = tidyTitle(text);
      if (level < deepest) {
        parent = EXTRAS.test(title) ? "" : title;
      }
      const named =
        level > 2 && parent && !NAMED.test(title) && isBare(title) ? `${parent} · ${title}` : title;
      sections.push({ title: named, paragraphs: [], words: 0 });
    } else if (level !== undefined && current?.paragraphs.length === 0 && isBare(current.title)) {
      current.title = `${current.title}. ${tidyTitle(text)}`;
    } else if (/\w/.test(text) && !/^(the end|finis)\W*$/i.test(text)) {
      current?.paragraphs.push(text.trim());
    }
  }
  return sections.flatMap((section) => {
    const words = countWords(section.paragraphs);
    return words >= EMPTY && !EXTRAS.test(section.title) ? [{ ...section, words }] : [];
  });
};

const totalWords = (sections: ReadonlyArray<Section>) => sections.reduce((sum, { words }) => sum + words, 0);

const sameTitle = (a: string, b: string) => {
  const [first, second] = [a, b].map((title) => title.toLowerCase().replaceAll(/[^\p{L}\d]/gu, ""));
  return first === second;
};

const findSections = (blocks: ReadonlyArray<Block>, bookTitle: string) => {
  let best = splitAt(blocks, 2);
  for (const deeper of [3, 4]) {
    const sections = splitAt(blocks, deeper);
    // Volumes sit above the real chapters in some long books.
    const tooLong = totalWords(best) > best.length * LONGEST * 2;
    if ((tooLong || best.length < 3) && sections.length > best.length * 2) {
      best = sections;
    }
  }
  // Whatever comes before the first numbered chapter is a preface or an essay about the book.
  const total = totalWords(best);
  for (const pattern of [NAMED, NUMBERED]) {
    const first = best.findIndex(({ title }) => pattern.test(title));
    const chapters = best.slice(Math.max(0, first));
    const numbered = chapters.filter(({ title }) => pattern.test(title));
    if (numbered.length > 2 && numbered.length * 3 > best.length && totalWords(chapters) * 3 > total * 2) {
      // A few books print their name over the first chapter in place of a number.
      const before = best[first - 1];
      const opening = before && before.words >= SHORTEST && sameTitle(before.title, bookTitle);
      return opening ? [before, ...chapters] : chapters;
    }
  }
  return best;
};

const joinShort = (sections: ReadonlyArray<Section>) => {
  const joined: Array<Section> = [];
  for (const [index, section] of sections.entries()) {
    const last = joined.at(-1);
    const ending = index === sections.length - 1 && section.words < SHORTEST;
    if (last && (last.words < SHORTEST || ending)) {
      joined[joined.length - 1] = {
        title: [last.title, section.title].filter(Boolean).join(" · "),
        paragraphs: [...last.paragraphs, ...(section.title ? [section.title] : []), ...section.paragraphs],
        words: last.words + section.words,
      };
    } else {
      joined.push(section);
    }
  }
  return joined;
};

const splitLong = ({ title, paragraphs, words }: Section): Array<ChapterText> => {
  const count = Math.ceil(words / LONGEST);
  if (count === 1) {
    return [{ title, paragraphs, words }];
  }
  const parts = Array.from({ length: count }, (): Array<string> => []);
  let before = 0;
  for (const paragraph of paragraphs) {
    const length = countWords([paragraph]);
    const middle = before + length / 2;
    parts[Math.min(count - 1, Math.floor((middle / words) * count))]?.push(paragraph);
    before += length;
  }
  const filled = parts.filter((part) => part.length > 0);
  return filled.map((part, index) => ({
    title: `${title} (${index + 1} of ${filled.length})`,
    paragraphs: part,
    words: countWords(part),
  }));
};

/** Splits a Project Gutenberg web page into chapters that take about ten minutes at most. */
export const splitChapters = (html: string, bookTitle: string) =>
  joinShort(findSections(readBlocks(html), bookTitle))
    .map((section) => ({ ...section, title: section.title || bookTitle }))
    .flatMap(splitLong);
