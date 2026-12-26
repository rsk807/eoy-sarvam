import type { InferRequestType } from "hono/client";

import type { api } from "@/api";

type Request = InferRequestType<(typeof api.chapters)[":id"]["$get"]>;
/** The languages come from the API, so a missing or extra one here is a type error. */
export type Language = NonNullable<Request["query"]["language"]>;

export const ENGLISH = "en-IN" satisfies Language;

/**
 * The only list of languages in the app. All of them are written from left to right, and Bulbul can read all of
 * them aloud. The locale is what Android calls the language, which for Odia is not what Sarvam calls it.
 */
export const LANGUAGES: Record<Language, { short: string; name: string; english: string; locale: string }> = {
  "en-IN": { short: "EN", name: "English", english: "English", locale: "en-IN" },
  "hi-IN": { short: "HI", name: "हिन्दी", english: "Hindi", locale: "hi-IN" },
  "bn-IN": { short: "BN", name: "বাংলা", english: "Bengali", locale: "bn-IN" },
  "mr-IN": { short: "MR", name: "मराठी", english: "Marathi", locale: "mr-IN" },
  "te-IN": { short: "TE", name: "తెలుగు", english: "Telugu", locale: "te-IN" },
  "ta-IN": { short: "TA", name: "தமிழ்", english: "Tamil", locale: "ta-IN" },
  "gu-IN": { short: "GU", name: "ગુજરાતી", english: "Gujarati", locale: "gu-IN" },
  "kn-IN": { short: "KN", name: "ಕನ್ನಡ", english: "Kannada", locale: "kn-IN" },
  "od-IN": { short: "OD", name: "ଓଡ଼ିଆ", english: "Odia", locale: "or-IN" },
  "ml-IN": { short: "ML", name: "മലയാളം", english: "Malayalam", locale: "ml-IN" },
  "pa-IN": { short: "PA", name: "ਪੰਜਾਬੀ", english: "Punjabi", locale: "pa-IN" },
};

export const isLanguage = (value: string | undefined): value is Language =>
  value !== undefined && Object.keys(LANGUAGES).includes(value);

/** The first of the phone's languages that we have, such as "hi", or English. */
export const pickLanguage = (phone: ReadonlyArray<string | null>): Language => {
  const choices = Object.keys(LANGUAGES).filter(isLanguage);
  for (const code of phone) {
    const match = choices.find((choice) => LANGUAGES[choice].locale.slice(0, 2) === code);
    if (match) {
      return match;
    }
  }
  return ENGLISH;
};
