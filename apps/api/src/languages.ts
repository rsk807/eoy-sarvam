/** Every language that both Sarvam Translate and Bulbul support. The books themselves are in English. */
export const LANGUAGES = [
  "en-IN",
  "hi-IN",
  "bn-IN",
  "gu-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "od-IN",
  "pa-IN",
  "ta-IN",
  "te-IN",
] as const;
export type Language = (typeof LANGUAGES)[number];

export const ENGLISH = "en-IN" satisfies Language;
