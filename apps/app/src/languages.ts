import type { InferRequestType } from "hono/client";

import type { api } from "@/api";

type Request = InferRequestType<(typeof api.chapters)[":id"]["$get"]>;
/** The languages come from the API, so a missing or extra one here is a type error. */
export type Language = NonNullable<Request["query"]["language"]>;

export const ENGLISH = "en-IN" satisfies Language;

export const LANGUAGES: Record<Language, { short: string; name: string; english: string }> = {
  "en-IN": { short: "EN", name: "English", english: "English" },
  "hi-IN": { short: "HI", name: "हिन्दी", english: "Hindi" },
  "bn-IN": { short: "BN", name: "বাংলা", english: "Bengali" },
  "mr-IN": { short: "MR", name: "मराठी", english: "Marathi" },
  "te-IN": { short: "TE", name: "తెలుగు", english: "Telugu" },
  "ta-IN": { short: "TA", name: "தமிழ்", english: "Tamil" },
  "gu-IN": { short: "GU", name: "ગુજરાતી", english: "Gujarati" },
  "kn-IN": { short: "KN", name: "ಕನ್ನಡ", english: "Kannada" },
  "od-IN": { short: "OD", name: "ଓଡ଼ିଆ", english: "Odia" },
  "ml-IN": { short: "ML", name: "മലയാളം", english: "Malayalam" },
  "pa-IN": { short: "PA", name: "ਪੰਜਾਬੀ", english: "Punjabi" },
};

export const isLanguage = (value: string | undefined): value is Language =>
  value !== undefined && Object.keys(LANGUAGES).includes(value);
