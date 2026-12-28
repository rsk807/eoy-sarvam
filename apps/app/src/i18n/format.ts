import type { TFunction } from "i18next";

import { ENGLISH, LANGUAGES } from "@/languages";
import type { Language } from "@/languages";

/** Android would use Marathi or Bengali digits. Coins, clocks and problems use 0 to 9, so dates do too. */
const localeOf = (language: Language) => `${LANGUAGES[language].locale}-u-nu-latn`;

const dateText = (day: string, language: Language, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(localeOf(language), { ...options, timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );

/** Saturday, for a day such as 2026-12-26. */
export const weekdayText = (day: string, language: Language) => dateText(day, language, { weekday: "long" });

/** S, or as many letters as the language needs. */
export const weekdayLetter = (day: string, language: Language) =>
  dateText(day, language, { weekday: "narrow" });

/** Sat, 26 Dec. */
export const shortDate = (day: string, language: Language) =>
  dateText(day, language, { weekday: "short", day: "numeric", month: "short" });

const dayOnly = (day: string) => String(Number(day.slice(8)));

/** 21 to 27 December, or 28 December to 3 January. */
export const rangeText = (from: string, to: string, language: Language, t: TFunction) => {
  const write = (day: string) => dateText(day, language, { day: "numeric", month: "long" });
  const [first, last] = [write(from), write(to)];
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  // Malayalam writes the month first, so there it is the second one that goes.
  const monthFirst = !/^\d/.test(first);
  return t("week.range", {
    from: sameMonth && !monthFirst ? dayOnly(from) : first,
    to: sameMonth && monthFirst ? dayOnly(to) : last,
  });
};

/** Some phones write PM and others pm. */
const clockTime = (time: Date, language: Language, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(localeOf(language), { ...options, hour: "numeric", hour12: true })
    .format(time)
    .toLowerCase();

/** 11:48 pm, on the phone's clock. */
export const timeText = (time: Date, language: Language) => clockTime(time, language, { minute: "2-digit" });

/** 11 pm, for a whole hour from 0 to 23. */
export const hourText = (hour: number, language: Language) =>
  clockTime(new Date(2026, 0, 1, hour), language, {});

const ENDINGS: Record<number, string> = { 1: "st", 2: "nd", 3: "rd" };

/** 9th in English. The other languages say how many times it was, so they need just the number. */
export const nthText = (count: number, language: Language) => {
  if (language !== ENGLISH) {
    return String(count);
  }
  const teen = count % 100 > 10 && count % 100 < 14;
  return `${count}${(teen ? undefined : ENDINGS[count % 10]) ?? "th"}`;
};

/** 1,23,456, which all our languages write the same way. */
export const numberText = (value: number) => value.toLocaleString("en-IN");
