// The API has no genre and no teaser for its chapters yet. Replace these with fields on /chapters.

export const GENRES = ["Classics", "Philosophy", "Memes"] as const;

type Book = { genre: (typeof GENRES)[number]; teaser: string };

const BOOKS: Record<string, Book> = {
  "pride-1": {
    genre: "Classics",
    teaser:
      "Chapter 1 opens with sharp wit as Mrs. Bennet plots to introduce her five daughters to a wealthy newcomer.",
  },
  rome: {
    genre: "Memes",
    teaser:
      "A rabbit, a pocket watch and a map where every road ends at the same dot. Where the joke came from, and why it feels true.",
  },
  "alice-1": {
    genre: "Classics",
    teaser: "Alice follows a White Rabbit with a pocket watch down a hole, and falls for a very long time.",
  },
  "time-1": {
    genre: "Classics",
    teaser:
      "After dinner, an inventor tells his doubtful guests that time is a dimension we can travel through.",
  },
  "meditations-2": {
    genre: "Philosophy",
    teaser: "A Roman emperor reminds himself that time is short, and that a calm mind is his own to keep.",
  },
};

/** Still sent by the API, but no longer part of the library. */
export const RETIRED = ["oz-1"];

export const bookOf = (id: string): Book => BOOKS[id] ?? { genre: "Classics", teaser: "" };
