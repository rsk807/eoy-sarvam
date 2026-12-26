import type { TFunction } from "i18next";

import type { Genre } from "@/reading";

/** Every shelf of the API, so a new one is a type error here until it has a name. */
const GENRE_KEYS = {
  Book: "genres.book",
  Philosophy: "genres.philosophy",
  Mystery: "genres.mystery",
  "Sci-Fi & Fantasy": "genres.fantasy",
  Romance: "genres.romance",
  Adventure: "genres.adventure",
  Humour: "genres.humour",
  Poetry: "genres.poetry",
  Plays: "genres.plays",
  Biography: "genres.biography",
  History: "genres.history",
  "Young Readers": "genres.young",
  "Short Stories": "genres.stories",
  Classics: "genres.classics",
} as const satisfies Record<Genre | "Book", string>;

const isKnown = (genre: string): genre is keyof typeof GENRE_KEYS => genre in GENRE_KEYS;

/** A shelf that was added after this version of the app keeps its English name. */
export const genreText = (genre: string, t: TFunction) => (isKnown(genre) ? t(GENRE_KEYS[genre]) : genre);
