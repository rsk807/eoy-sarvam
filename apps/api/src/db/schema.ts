import {
  bigint,
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

import { CURRENCIES, MATHS_LEVELS, STUCK_REASONS } from "../economy";
import { ENGLISH, LANGUAGES } from "../languages";
import type { Problem } from "../problems";

export const currencyEnum = pgEnum("currency", CURRENCIES);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const userId = () =>
  uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

const bytes = customType<{ data: Buffer; driverData: Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (value) => Buffer.from(value),
});

export const users = pgTable("users", {
  id: uuid().primaryKey().defaultRandom(),
  username: text().notNull().unique(),
  /** Whether friends can see that they are on a break, and send a challenge. */
  sharing: boolean().notNull().default(false),
  createdAt: createdAt(),
});

export const passkeys = pgTable(
  "passkeys",
  {
    /** The credential ID, as the phone's passkey manager chose it. */
    id: text().primaryKey(),
    userId: userId(),
    publicKey: bytes("public_key").notNull(),
    /** Goes up with each use on some devices, which exposes a copied passkey. Synced passkeys keep it at 0. */
    counter: bigint({ mode: "number" }).notNull(),
    createdAt: createdAt(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  },
  (table) => [index().on(table.userId)],
);

/** What a passkey has to sign. Each one works once, for a few minutes. */
export const challenges = pgTable("challenges", {
  id: uuid().primaryKey().defaultRandom(),
  challenge: text().notNull(),
  /** The account being created. Both are null for a sign-in. */
  userId: uuid("user_id"),
  username: text(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    /** SHA-256 of the phone's token. The token itself is only ever on the phone. */
    tokenHash: text("token_hash").notNull().unique(),
    createdAt: createdAt(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index().on(table.userId)],
);

/** Every coin earned or spent. A balance is the sum of its rows, so it can always be explained. */
export const ledger = pgTable(
  "ledger",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    currency: currencyEnum().notNull(),
    amount: integer().notNull(),
    reason: text({
      enum: [
        "water",
        "read",
        "quiz",
        "unlock",
        "todo",
        "maths",
        "challenge",
        "gym",
        "call",
        "daily",
        "clothes",
      ],
    }).notNull(),
    /** Made by the phone, so a retried request cannot count twice. */
    key: text().notNull(),
    /** The day in India, as YYYY-MM-DD. Daily limits and streaks use it. */
    day: text().notNull(),
    createdAt: createdAt(),
  },
  (table) => [unique().on(table.userId, table.key), index().on(table.userId, table.day)],
);

export const unlocks = pgTable(
  "unlocks",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    key: text().notNull(),
    minutes: integer().notNull(),
    /** Only for breaks from when one kind of coin paid for all of it. The ledger has the coins of the others. */
    currency: currencyEnum(),
    cost: integer().notNull(),
    createdAt: createdAt(),
  },
  (table) => [unique().on(table.userId, table.key)],
);

export const pairingCodes = pgTable("pairing_codes", {
  code: text().primaryKey(),
  userId: userId(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const laptops = pgTable("laptops", {
  id: uuid().primaryKey().defaultRandom(),
  userId: userId(),
  name: text().notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: createdAt(),
});

/** One stretch of agent work. It is running while endedAt is null and lastSeenAt is recent. */
export const agentSessions = pgTable(
  "agent_sessions",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    laptopId: uuid("laptop_id")
      .notNull()
      .references(() => laptops.id, { onDelete: "cascade" }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    /** When the phone was told that it finished. Null when it was not. */
    alertedAt: timestamp("alerted_at", { withTimezone: true }),
  },
  (table) => [index().on(table.userId, table.startedAt)],
);

/** Every English book in Project Gutenberg's catalogue. */
export const books = pgTable(
  "books",
  {
    /** Project Gutenberg's number for the book. */
    id: integer().primaryKey(),
    title: text().notNull(),
    author: text().notNull(),
    genres: text().array().notNull(),
    /** Title, author and subjects in plain lowercase letters. */
    search: text().notNull(),
    /** These three stay empty until the text is downloaded. */
    summary: text(),
    chapterCount: integer("chapter_count"),
    words: integer(),
    /** When the catalogue last listed it. */
    listedAt: timestamp("listed_at", { withTimezone: true }).notNull(),
  },
  (table) => [index().using("gin", table.genres), index().on(table.listedAt)],
);

const bookId = () =>
  integer("book_id")
    .notNull()
    .references(() => books.id, { onDelete: "cascade" });

/** The text, saved the first time someone opens the book. Positions start at 1. */
export const bookChapters = pgTable(
  "book_chapters",
  {
    bookId: bookId(),
    position: integer().notNull(),
    title: text().notNull(),
    paragraphs: jsonb().$type<Array<string>>().notNull(),
    words: integer().notNull(),
  },
  (table) => [primaryKey({ columns: [table.bookId, table.position] })],
);

export const bookCovers = pgTable("book_covers", {
  bookId: bookId().primaryKey(),
  /** Null when the book has no cover, so nobody keeps asking for it. */
  webp: bytes(),
});

/** How much each person made the server fetch or pay for that day. */
export const dailyUsage = pgTable(
  "daily_usage",
  {
    userId: userId(),
    day: text().notNull(),
    kind: text({
      enum: [
        "audio",
        "quiz",
        "book",
        "translation",
        "todo",
        "document",
        "photo",
        "workout",
        "speech",
        "friend",
      ],
    }).notNull(),
    used: integer().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.day, table.kind] })],
);

/** Written by AI and proved with a photo. The photo itself is never saved. */
export const todos = pgTable(
  "todos",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    title: text().notNull(),
    /** What to do, and what the photo has to show. */
    proof: text().notNull(),
    currency: currencyEnum().notNull(),
    /** The last day in India that pays in full, as YYYY-MM-DD. */
    due: text().notNull(),
    /** Null while it is a draft. Each person has one draft at most. */
    savedAt: timestamp("saved_at", { withTimezone: true }),
    doneAt: timestamp("done_at", { withTimezone: true }),
    earned: integer(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.userId)],
);

/** What AI said to someone who could not start, kept so that each answer is only paid for once. */
export const todoHints = pgTable(
  "todo_hints",
  {
    todoId: uuid("todo_id")
      .notNull()
      .references(() => todos.id, { onDelete: "cascade" }),
    reason: text({ enum: STUCK_REASONS }).notNull(),
    language: text({ enum: LANGUAGES }).notNull(),
    step: text().notNull(),
    note: text().notNull(),
    createdAt: createdAt(),
  },
  (table) => [primaryKey({ columns: [table.todoId, table.reason, table.language] })],
);

/** A workout. Each person has at most one that is not done. The photo itself is never saved. */
export const gymSessions = pgTable(
  "gym_sessions",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    /** On the server's clock. */
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    /** A short line that AI wrote, such as "Squats and treadmill". What they said is not saved. */
    workout: text(),
    /** When the accepted photo arrived. */
    doneAt: timestamp("done_at", { withTimezone: true }),
    earned: integer(),
  },
  (table) => [index().on(table.userId)],
);

/** A game of quick maths. Every row counts towards the daily limit, also when it was never finished. */
export const mathsRounds = pgTable(
  "maths_rounds",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    /** Made by the phone, so a retried start does not use up a second round. */
    key: text().notNull(),
    level: text({ enum: MATHS_LEVELS }).notNull(),
    problems: jsonb().$type<Array<Problem>>().notNull(),
    /** The day in India it was started, as YYYY-MM-DD. */
    day: text().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    /** These five stay empty until it is finished. */
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    solved: integer(),
    /** Without the countdown, and with the time added for skipped problems. */
    timeMs: bigint("time_ms", { mode: "number" }),
    earned: integer(),
    newBest: boolean("new_best"),
  },
  (table) => [unique().on(table.userId, table.key), index().on(table.userId, table.day)],
);

const otherUserId = (name: string) =>
  uuid(name)
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

/** Asked, and not answered yet. */
export const friendRequests = pgTable(
  "friend_requests",
  {
    userId: userId(),
    /** Who has to say yes. */
    toUserId: otherUserId("to_user_id"),
    createdAt: createdAt(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.toUserId] }), index().on(table.toUserId)],
);

/** Two rows for each friendship, one for each person. */
export const friends = pgTable(
  "friends",
  {
    userId: userId(),
    friendId: otherUserId("friend_id"),
    /** The user wants no challenges from this friend, who is not told. */
    muted: boolean().notNull().default(false),
    createdAt: createdAt(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.friendId] })],
);

/** A to-do that a friend sends during a break. It is open until it is done or skipped, or the day is over. */
export const friendChallenges = pgTable(
  "friend_challenges",
  {
    /** Made by the sender's phone, so a retried request sends it once. */
    id: uuid().primaryKey(),
    /** Who has to do it. */
    userId: userId(),
    fromUserId: otherUserId("from_user_id"),
    /** The break it interrupted. */
    unlockId: uuid("unlock_id")
      .notNull()
      .references(() => unlocks.id, { onDelete: "cascade" }),
    title: text().notNull(),
    proof: text().notNull(),
    currency: currencyEnum().notNull(),
    /** The day in India, as YYYY-MM-DD. */
    day: text().notNull(),
    doneAt: timestamp("done_at", { withTimezone: true }),
    skippedAt: timestamp("skipped_at", { withTimezone: true }),
    /** What it paid the person who did it. */
    earned: integer(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.fromUserId, table.day)],
);

/** When a user first opened a chapter that day. A chapter's id is its book's id and its position: "1342-1". */
export const readings = pgTable(
  "readings",
  {
    userId: userId(),
    chapterId: text("chapter_id").notNull(),
    day: text().notNull(),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.chapterId, table.day] })],
);

/** Audio from Bulbul, kept so that each part is only paid for once. */
export const chapterAudio = pgTable(
  "chapter_audio",
  {
    chapterId: text("chapter_id").notNull(),
    /** Audio from before there were translations is English. */
    language: text({ enum: LANGUAGES }).notNull().default(ENGLISH),
    part: integer().notNull(),
    mp3: bytes().notNull(),
    createdAt: createdAt(),
  },
  (table) => [primaryKey({ columns: [table.chapterId, table.language, table.part] })],
);

/** Chapters from Sarvam Translate, kept so that each language is only paid for once. */
export const chapterTranslations = pgTable(
  "chapter_translations",
  {
    chapterId: text("chapter_id").notNull(),
    language: text({ enum: LANGUAGES }).notNull(),
    /** The chapter's own name. The book's title and author stay as they are. */
    chapter: text().notNull(),
    paragraphs: jsonb().$type<Array<string>>().notNull(),
    createdAt: createdAt(),
  },
  (table) => [primaryKey({ columns: [table.chapterId, table.language] })],
);

/** English questions from Sarvam 105B, one set for each chapter. */
export const quizzes = pgTable("quizzes", {
  chapterId: text("chapter_id").primaryKey(),
  questions: jsonb().notNull(),
  createdAt: createdAt(),
});

/** The same questions and answers in other languages. */
export const quizTranslations = pgTable(
  "quiz_translations",
  {
    chapterId: text("chapter_id").notNull(),
    language: text({ enum: LANGUAGES }).notNull(),
    questions: jsonb().notNull(),
    createdAt: createdAt(),
  },
  (table) => [primaryKey({ columns: [table.chapterId, table.language] })],
);
