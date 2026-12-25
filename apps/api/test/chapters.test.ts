import { describe, expect, test } from "bun:test";

import { splitChapters } from "../src/chapters";

const words = (count: number) => `<p>${"word ".repeat(count)}</p>`;
const fourChapters = (from: number) =>
  [0, 1, 2, 3].map((index) => `<h3>Chapter ${from + index}</h3>${words(2000)}`).join("");
const titles = (html: string) => splitChapters(html, "The Book").map(({ title }) => title);

describe("splitting a book into chapters", () => {
  test("leaves out the licence, contents, prefaces, page numbers, captions and footnotes", () => {
    const [chapter, ...others] = splitChapters(
      `<section class="pg-boilerplate" id="pg-header"><h2>The Project Gutenberg eBook</h2>${words(300)}</section>
       <h1>The Book</h1><h2>CONTENTS</h2>${words(300)}<h2>THE PREFACE</h2>${words(300)}
       <h2>CHAPTER I.</h2>
       <p>It<span class="pagenum">{2}</span> be&shy;gan <i>one</i>
       night.[1]<br>Then &amp; there.</p><p class="caption">A picture</p>${words(300)}
       <div class="footnote"><p>A note.</p></div><p>THE END</p>
       <h2>THE FULL PROJECT GUTENBERG LICENSE</h2>${words(300)}`,
      "The Book",
    );
    expect(others).toEqual([]);
    expect(chapter?.title).toBe("Chapter I");
    expect(chapter?.paragraphs.map((text) => text.replaceAll("\u00AD", "").slice(0, 40))).toEqual([
      "It began one night.\nThen & there.",
      "word word word word word word word word ",
    ]);
  });

  test("makes shouted titles readable", () => {
    const html = [
      "CHAPTER IV<br>A TEA-PARTY IN THE GARDEN",
      "V. D’ARTAGNAN’S HORSE.",
      "VI. The Quiet Room",
      "VII. THE 16TH OF JULY",
    ]
      .map((title) => `<h2>${title}</h2>${words(300)}`)
      .join("");
    expect(titles(html)).toEqual([
      "Chapter IV. A Tea-Party in the Garden",
      "V. D’Artagnan’s Horse",
      "VI. The Quiet Room",
      "VII. The 16th of July",
    ]);
  });

  test("uses the chapters inside volumes when the volumes are long", () => {
    const html = `<h2>VOLUME ONE</h2>${fourChapters(1)}<h2>VOLUME TWO</h2>${fourChapters(5)}`;
    expect(titles(html)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((number) => `Chapter ${number}`));
  });

  test("splits long chapters between paragraphs, and joins very short ones", () => {
    const html = `<h2>I. Long</h2>${words(1500).repeat(4)}<h2>II. Short</h2>${words(100)}<h2>III. Next</h2>${words(900)}`;
    const chapters = splitChapters(html, "The Book");
    expect(chapters.map(({ title, words: count }) => [title, count])).toEqual([
      ["I. Long (1 of 3)", 1500],
      ["I. Long (2 of 3)", 3000],
      ["I. Long (3 of 3)", 1500],
      ["II. Short · III. Next", 1000],
    ]);
  });

  test("keeps everything when only the end of a book has numbered parts", () => {
    const html = `<h2>One Story</h2>${words(2000)}<h2>Another</h2>${words(2000)}<h2>Chapter 1</h2>${words(300)}`;
    expect(titles(html)).toEqual(["One Story", "Another", "Chapter 1"]);
  });

  test("a book without headings is named after itself, and a page without text gives nothing", () => {
    expect(titles(words(500))).toEqual(["The Book"]);
    expect(titles("<h2>Chapter 1</h2><img>")).toEqual([]);
  });
});
