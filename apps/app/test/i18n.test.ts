import { describe, expect, test } from "bun:test";

import { DICTIONARIES, createI18n } from "@/i18n/create";
import {
  hourText,
  nthText,
  numberText,
  rangeText,
  shortDate,
  timeText,
  weekdayLetter,
  weekdayText,
} from "@/i18n/format";
import { PluralRules } from "@/i18n/plurals";
import { ENGLISH, LANGUAGES, isLanguage, pickLanguage } from "@/languages";
import type { Language } from "@/languages";

const languages = Object.keys(LANGUAGES).filter(isLanguage);
const translated = languages.filter((language) => language !== ENGLISH);

/** Every text under its key, such as common.back. */
const textsOf = (language: Language) => {
  const dictionary = Object.entries(DICTIONARIES).find(([code]) =>
    LANGUAGES[language].locale.startsWith(`${code}-`),
  )?.[1];
  return new Map(
    Object.entries(dictionary ?? {}).flatMap(([group, texts]) =>
      Object.entries(texts).map(([key, text]) => [`${group}.${key}`, text] as const),
    ),
  );
};
const english = textsOf(ENGLISH);
const valuesIn = (text = "") => (text.match(/\{\{?\w+\}?\}/g) ?? []).toSorted();

const SCRIPTS: Partial<Record<Language, RegExp>> = {
  "hi-IN": /\p{Script=Devanagari}/u,
  "mr-IN": /\p{Script=Devanagari}/u,
  "bn-IN": /\p{Script=Bengali}/u,
  "gu-IN": /\p{Script=Gujarati}/u,
  "kn-IN": /\p{Script=Kannada}/u,
  "ml-IN": /\p{Script=Malayalam}/u,
  "od-IN": /\p{Script=Oriya}/u,
  "pa-IN": /\p{Script=Gurmukhi}/u,
  "ta-IN": /\p{Script=Tamil}/u,
  "te-IN": /\p{Script=Telugu}/u,
};
/** The same in every language. */
const UNTRANSLATED = new Set(["units.liters", "units.ml", "start.handleExample", "library.bookBy"]);

describe.each(translated)("%s", (language) => {
  const texts = textsOf(language);

  test("has every text, with the same values in it", () => {
    expect([...texts.keys()]).toEqual([...english.keys()]);
    const wrong = [...texts].filter(
      ([key, text]) => text.trim() === "" || !Bun.deepEquals(valuesIn(text), valuesIn(english.get(key))),
    );
    expect(wrong).toEqual([]);
  });

  test("is written in its own script, with the digits 0 to 9", () => {
    const wrong = [...texts].filter(
      ([key, text]) =>
        /[^0-9\P{Nd}]/u.test(text) || (!UNTRANSLATED.has(key) && !SCRIPTS[language]?.test(text)),
    );
    expect(wrong).toEqual([]);
  });

  test("writes dates in its own words, with the digits 0 to 9", () => {
    const words = [weekdayText("2026-12-26", language), weekdayLetter("2026-12-26", language)];
    for (const word of words) {
      expect(word).toMatch(SCRIPTS[language] ?? "");
    }
    expect(shortDate("2026-12-26", language)).toMatch(/(^|\D)26(\D|$)/);
  });
});

test("dates and numbers in English", () => {
  expect(weekdayText("2026-12-26", ENGLISH)).toBe("Saturday");
  expect(weekdayLetter("2026-12-26", ENGLISH)).toBe("S");
  expect(shortDate("2026-12-26", ENGLISH)).toMatch(/^Sat,? 26 Dec$/);
  expect(numberText(1_234_567)).toBe("12,34,567");
});

test("a week in one month names it once, and a week in two months names both", () => {
  const english = createI18n(ENGLISH);
  expect<string>(rangeText("2026-12-21", "2026-12-27", ENGLISH, english.t)).toBe("21 to 27 December");
  expect<string>(rangeText("2026-12-28", "2027-01-03", ENGLISH, english.t)).toBe("28 December to 3 January");
  const malayalam = createI18n("ml-IN");
  expect<string>(rangeText("2026-12-21", "2026-12-27", "ml-IN", malayalam.t)).toBe("ഡിസംബർ 21 മുതൽ 27 വരെ");
});

test("clock times, with the digits 0 to 9", () => {
  expect(timeText(new Date(2026, 11, 26, 23, 48), ENGLISH)).toMatch(/^11:48\spm$/);
  expect(hourText(23, ENGLISH)).toMatch(/^11\spm$/);
  expect(hourText(7, ENGLISH)).toMatch(/^7\sam$/);
  for (const language of languages) {
    expect(timeText(new Date(2026, 11, 26, 23, 48), language)).toContain("11:48");
  }
});

test("counts tries as 1st, 2nd, 3rd, 11th and 21st in English, and as plain numbers elsewhere", () => {
  const counts = [1, 2, 3, 4, 11, 12, 13, 21, 22, 111];
  expect(counts.map((count) => nthText(count, ENGLISH)).join(" ")).toBe(
    "1st 2nd 3rd 4th 11th 12th 13th 21st 22nd 111th",
  );
  expect(nthText(21, "hi-IN")).toBe("21");
});

test("our plural rules are the ones of Intl, which phones do not have", () => {
  for (const { locale } of Object.values(LANGUAGES)) {
    const ours = new PluralRules(locale);
    const real = new Intl.PluralRules(locale);
    expect(ours.resolvedOptions().pluralCategories.toSorted()).toEqual(
      real.resolvedOptions().pluralCategories.toSorted(),
    );
    for (const count of [0, 1, 2, 3, 5, 10, 11, 21, 100, 101, 100_000]) {
      expect(`${locale} ${count} ${ours.select(count)}`).toBe(`${locale} ${count} ${real.select(count)}`);
    }
  }
});

test("the language changes at once, and one or many take the right form", async () => {
  const i18n = createI18n(ENGLISH);
  expect<string>(i18n.t("common.appsLocked", { count: 1 })).toBe("1 app locked");
  expect<string>(i18n.t("common.appsLocked", { count: 0 })).toBe("0 apps locked");
  for (const language of languages) {
    await i18n.changeLanguage(LANGUAGES[language].locale);
    expect<string>(i18n.t("common.back")).toBe(textsOf(language).get("common.back") ?? "");
    expect(i18n.t("common.appsLocked", { count: 3 })).toContain("3");
  }
});

test("a missing text shows English, and an unknown one does not crash", () => {
  const i18n = createI18n("hi-IN");
  i18n.removeResourceBundle("hi", "translation");
  expect(i18n.t("common.back")).toBe("Back");
  expect(i18n.exists("common.nowhere")).toBe(false);
});

test("starts in the first language of the phone that we have", () => {
  expect(pickLanguage(["mr", "en"])).toBe("mr-IN");
  expect(pickLanguage(["or"])).toBe("od-IN");
  expect(pickLanguage(["fr", null, "ta"])).toBe("ta-IN");
  expect(pickLanguage(["fr"])).toBe(ENGLISH);
  expect(pickLanguage([])).toBe(ENGLISH);
});

/** Friends and Challenges came after the plan in issue 31, so they are still in English. */
const NOT_YET = /^app\/(friends|challenge)\//;

test("no screen has its own text in a label or a title", async () => {
  const attribute =
    /\b(?:title|label|note|text|placeholder|suffix|accessibilityLabel|accessibilityHint)=(?:"[^"]*[A-Za-z]|\{(?:"|`[A-Za-z]))[^\n]*/g;
  const found: Array<string> = [];
  const source = `${import.meta.dir}/../src`;
  for await (const path of new Bun.Glob("**/*.tsx").scan(source)) {
    if (NOT_YET.test(path)) {
      continue;
    }
    const code = await Bun.file(`${source}/${path}`).text();
    found.push(...(code.match(attribute) ?? []).map((match) => `${path}: ${match}`));
  }
  expect(found).toEqual([]);
});
