import { index, integer, pgEnum, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

import { CURRENCIES } from "../economy";

export const currencyEnum = pgEnum("currency", CURRENCIES);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const userId = () =>
  uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

export const users = pgTable("users", {
  id: uuid().primaryKey().defaultRandom(),
  username: text().notNull().unique(),
  /** SHA-256 of the phone's token. The token itself is only ever on the phone. */
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: createdAt(),
});

/** Every coin earned or spent. A balance is the sum of its rows, so it can always be explained. */
export const ledger = pgTable(
  "ledger",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    currency: currencyEnum().notNull(),
    amount: integer().notNull(),
    reason: text({ enum: ["water", "unlock"] }).notNull(),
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
