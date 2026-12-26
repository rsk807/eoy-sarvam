import { createInstance } from "i18next";

import { bn } from "@/i18n/locales/bn";
import { en } from "@/i18n/locales/en";
import { gu } from "@/i18n/locales/gu";
import { hi } from "@/i18n/locales/hi";
import { kn } from "@/i18n/locales/kn";
import { ml } from "@/i18n/locales/ml";
import { mr } from "@/i18n/locales/mr";
import { or } from "@/i18n/locales/or";
import { pa } from "@/i18n/locales/pa";
import { ta } from "@/i18n/locales/ta";
import { te } from "@/i18n/locales/te";
import { addPluralRules } from "@/i18n/plurals";
import { LANGUAGES } from "@/languages";
import type { Language } from "@/languages";

export const DICTIONARIES = { bn, en, gu, hi, kn, ml, mr, or, pa, ta, te };

/** Every language is inside the app, so it works offline and changes at once. A missing text shows English. */
export const createI18n = (language: Language) => {
  addPluralRules();
  const i18n = createInstance();
  void i18n.init({
    lng: LANGUAGES[language].locale,
    fallbackLng: "en",
    load: "languageOnly",
    resources: Object.fromEntries(
      Object.entries(DICTIONARIES).map(([code, translation]) => [code, { translation }]),
    ),
    initAsync: false,
    // React Native shows text as it is, so there is nothing to escape.
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });
  return i18n;
};
