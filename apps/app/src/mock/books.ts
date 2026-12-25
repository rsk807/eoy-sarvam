// The API has no genre and no teaser for its chapters yet. Replace these with fields on /chapters.

export const GENRES = ["Classics", "Philosophy"] as const;

type Book = { genre: (typeof GENRES)[number]; teaser: string };

const BOOKS: Record<string, Book> = {
  "pride-1": {
    genre: "Classics",
    teaser:
      "Chapter 1 opens with sharp wit as Mrs. Bennet plots to introduce her five daughters to a wealthy newcomer.",
  },
  "oz-1": {
    genre: "Classics",
    teaser: "A Kansas cyclone lifts a small grey farmhouse into the sky, with Dorothy and Toto still inside.",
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

/** Has a cover but no text in the API yet, so it cannot be opened. */
export const COMING_SOON = { id: "rome", title: "All Roads Return to Rome", author: "" };

export const bookOf = (id: string): Book => BOOKS[id] ?? { genre: "Classics", teaser: "" };
