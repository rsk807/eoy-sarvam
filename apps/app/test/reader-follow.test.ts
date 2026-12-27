import { describe, expect, test } from "bun:test";

import {
  PRELOAD_LEAD_SECONDS,
  buildReaderLines,
  centeredLine,
  jumpDirectionFor,
  mergeRecentEntries,
  partWithLine,
  putCapped,
  scrollYForLine,
  seekTargetForLine,
  shouldPreloadNext,
  spokenLine,
  toggleBookmarkEntry,
  upsertRecent,
} from "../src/reader-follow";

const sampleRecent = (id: number) => ({
  id,
  title: `Book ${id}`,
  author: "Author",
  genre: "Classics",
  chapterId: `${id}-1`,
  chapter: "Chapter 1",
  chapters: 10,
  chapterMinutes: 5,
  done: 1,
  minutes: 5,
});

describe("reader line splitting & audio sync helpers", () => {
  test("splits long paragraphs into compact Spotify-style lines without losing text", () => {
    const paragraphs = [
      "Mr. Bennet was so odd a mixture of quick parts, sarcastic humour, reserve, and caprice, that the experience of three-and-twenty years had been insufficient to make his wife understand his character.",
      "Her mind was less difficult to develop. She was a woman of mean understanding, little information, and uncertain temper.",
      "पहला वाक्य यहाँ खत्म होता है। दूसरा वाक्य भी आराम से अलग पंक्ति में आता है।",
    ];
    const lines = buildReaderLines(paragraphs);

    expect(lines.length).toBeGreaterThan(paragraphs.length);
    expect(lines[0]?.isParagraphStart).toBe(true);
    expect(lines[0]?.text.startsWith("Mr. Bennet")).toBe(true);
    expect(lines.some((line) => line.isParagraphStart && line.paragraphIndex === 1)).toBe(true);
    expect(lines.some((line) => line.paragraphIndex === 2 && line.text.includes("पहला वाक्य"))).toBe(true);
    expect(lines.some((line) => line.paragraphIndex === 2 && line.text.includes("दूसरा वाक्य"))).toBe(true);
    // Every line stays compact enough to scroll smoothly line-by-line inside tall paragraphs.
    for (const line of lines) {
      expect(line.text.length).toBeLessThanOrEqual(135);
      expect(line.end).toBeGreaterThan(line.start);
    }
  });

  test("maps double-tapped lines cleanly to audio parts and seek ratios inside a long paragraph", () => {
    const longSentence =
      "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. ";
    const paragraphs = [
      longSentence.repeat(12).trim(),
      longSentence.repeat(18).trim(),
      "Final closing line.",
    ];
    const lines = buildReaderLines(paragraphs);

    const firstTarget = seekTargetForLine(lines, paragraphs, 0);
    expect(firstTarget.part).toBe(0);
    expect(firstTarget.ratio).toBe(0);

    const midLine = Math.floor(lines.length / 3);
    const midTarget = seekTargetForLine(lines, paragraphs, midLine);
    expect(midTarget.part).toBe(partWithLine(lines, paragraphs, midLine));
    expect(midTarget.ratio).toBeGreaterThan(0);
    expect(midTarget.ratio).toBeLessThanOrEqual(0.98);
    expect(spokenLine(lines, paragraphs, midTarget.part, midTarget.ratio)).toBe(midLine);

    const laterLine = lines.length - 5;
    const laterTarget = seekTargetForLine(lines, paragraphs, laterLine);
    expect(laterTarget.part).toBeGreaterThan(0);
    expect(laterTarget.ratio).toBeLessThanOrEqual(0.98);
    expect(spokenLine(lines, paragraphs, laterTarget.part, laterTarget.ratio)).toBe(laterLine);

    const lastIdx = lines.length - 1;
    const lastTarget = seekTargetForLine(lines, paragraphs, lastIdx);
    expect(lastTarget.part).toBeGreaterThan(0);
    // Clamped to 0.98 so seeking to the very last line never immediately triggers didJustFinish.
    expect(lastTarget.ratio).toBe(0.98);
  });

  test("preloads next audio part ~10 real seconds before end across playback speeds", () => {
    expect(PRELOAD_LEAD_SECONDS).toBe(10);
    expect(shouldPreloadNext(0, 3, 45, 60, 1)).toBe(false);
    expect(shouldPreloadNext(0, 3, 50, 60, 1)).toBe(true);
    // At 1.5x speed, 15s of audio is 10 real seconds remaining.
    expect(shouldPreloadNext(0, 3, 44, 60, 1.5)).toBe(false);
    expect(shouldPreloadNext(0, 3, 45, 60, 1.5)).toBe(true);
    // Never preload on the last part or before duration is known.
    expect(shouldPreloadNext(2, 3, 58, 60, 1)).toBe(false);
    expect(shouldPreloadNext(0, 3, 0, 0, 1)).toBe(false);
  });

  test("highlights the focal line only once scrolled past the top of the chapter", () => {
    const rects = {
      0: { y: 40, height: 60 },
      1: { y: 108, height: 60 },
      2: { y: 176, height: 60 },
      3: { y: 244, height: 60 },
      4: { y: 312, height: 60 },
    };
    expect(centeredLine(rects, 5, 0, 400)).toBeUndefined();
    expect(centeredLine(rects, 5, 60, 400)).toBeUndefined();
    // At scrollY 120, focal band is 120 + 400*0.42 = 288 -> line 3 (244..304).
    expect(centeredLine(rects, 5, 120, 400)).toBe(3);
  });

  test("places active line on the focal band and agrees with centeredLine on restore", () => {
    const rect = { y: 480, height: 60 };
    const y = scrollYForLine(rect, 400, 1600);
    // rect center = 510; 510 - 400*0.42 = 342.
    expect(y).toBe(342);
    expect(centeredLine({ 0: rect }, 1, y, 400)).toBe(0);
    // Very tall block aligns its top with padding instead of clipping its opening lines.
    expect(scrollYForLine({ y: 500, height: 600 }, 400, 2000)).toBe(476);
  });

  test("shows jump-to-audio arrow direction when spoken line is off-screen or scrolled away", () => {
    const line = { y: 800, height: 60 };
    expect(jumpDirectionFor(line, 100, 400, true)).toBe("down");
    expect(jumpDirectionFor(line, 1000, 400, true)).toBe("up");
    expect(jumpDirectionFor(line, 660, 400, true)).toBeUndefined();
    expect(jumpDirectionFor(line, 440, 400, false)).toBe("down");
  });

  test("caps local progress maps, recents, and manual bookmarks so storage stays bounded", () => {
    let map: Record<string, number> = {};
    for (let i = 0; i < 6; i += 1) {
      map = putCapped(map, `ch-${i}`, i, 3);
    }
    expect(Object.keys(map)).toEqual(["ch-3", "ch-4", "ch-5"]);

    const recent1 = upsertRecent(
      [sampleRecent(1), sampleRecent(2)],
      { ...sampleRecent(2), chapterId: "2-2" },
      2,
    );
    expect(recent1.map((item) => item.id)).toEqual([2, 1]);
    expect(recent1[0]?.chapterId).toBe("2-2");

    const merged = mergeRecentEntries(
      [{ ...sampleRecent(9), chapterId: "9-3", chapter: "Ch 3" }],
      [sampleRecent(9), sampleRecent(4)],
      12,
    );
    expect(merged.map((item) => item.id)).toEqual([9, 4]);
    expect(merged[0]?.chapterId).toBe("9-3");

    const added = toggleBookmarkEntry([], {
      bookId: 9,
      title: "Book 9",
      author: "Author",
      genre: "Classics",
      chapterId: "9-3",
      chapter: "Ch 3",
      line: 14,
    });
    expect(added.saved).toBe(true);
    expect(added.next).toHaveLength(1);
    const removed = toggleBookmarkEntry(added.next, {
      bookId: 9,
      title: "Book 9",
      author: "Author",
      genre: "Classics",
    });
    expect(removed.saved).toBe(false);
    expect(removed.next).toHaveLength(0);
  });
});
