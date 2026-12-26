import { LANGUAGES } from "@/languages";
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

/** 1,23,456, which all our languages write the same way. */
export const numberText = (value: number) => value.toLocaleString("en-IN");
