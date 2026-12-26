import {
  bigint,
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

import { CURRENCIES } from "../economy";
import { ENGLISH, LANGUAGES } from "../languages";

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
    reason: text({ enum: ["water", "read", "quiz", "unlock"] }).notNull(),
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
    /** Null for the free daily emergency pass. */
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
  },
  (table) => [index().on(table.userId, table.startedAt)],
);

/** When a user first opened a chapter that day. */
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

/** How much each person made the server pay for that day. */
export const dailyUsage = pgTable(
  "daily_usage",
  {
    userId: userId(),
    day: text().notNull(),
    kind: text({ enum: ["audio", "quiz", "translation"] }).notNull(),
    used: integer().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.day, table.kind] })],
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
