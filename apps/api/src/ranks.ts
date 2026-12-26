import { and, eq, gt, gte, lte, max, or, sql } from "drizzle-orm";

import type { Database } from "./db";
import { ledger, users } from "./db/schema";
import type { Board, Currency } from "./economy";
import { RANKS_SHOWN, weekStartOf, yesterdayOf } from "./economy";

/**
 * The best players on one board, and where the caller stands even when that is further down.
 * Equal scores go to the longer streak, equal streaks to the higher score, and then to the first username.
 */
export const getRanks = async (db: Database, userId: string, by: Board, now: Date) => {
  // One point for each coin earned. Spending is a negative row, so it never lowers a score.
  const earned = gt(ledger.amount, 0);
  const totals = db.$with("totals").as(
    db
      .select({
        userId: ledger.userId,
        currency: ledger.currency,
        total: sql<number>`sum(${ledger.amount})`.as("total"),
      })
      .from(ledger)
      .where(and(earned, by === "week" ? gte(ledger.day, weekStartOf(now)) : undefined))
      .groupBy(ledger.userId, ledger.currency),
  );
  const scores = db.$with("scores").as(
    db
      .select({
        userId: totals.userId,
        points: sql<number>`sum(${totals.total})::int`.as("points"),
        strongest:
          sql<Currency | null>`(array_agg(${totals.currency} order by ${totals.total} desc, ${totals.currency}))[1]`.as(
            "strongest",
          ),
      })
      .from(totals)
      .groupBy(totals.userId),
  );
  const days = db.$with("days").as(
    db
      .select({
        userId: ledger.userId,
        day: ledger.day,
        // Going back a day adds one to the row number, so days in a row all share the same run.
        run: sql`${ledger.day}::date + (row_number() over (partition by ${ledger.userId} order by ${ledger.day} desc))::int`.as(
          "run",
        ),
      })
      .from(ledger)
      .where(earned)
      .groupBy(ledger.userId, ledger.day),
  );
  // The same rule as streakOf: only a run that reached yesterday or today still counts.
  const streaks = db.$with("streaks").as(
    db
      .select({ userId: days.userId, streak: sql<number>`count(*)::int`.as("streak") })
      .from(days)
      .groupBy(days.userId, days.run)
      .having(gte(max(days.day), yesterdayOf(now))),
  );

  const points = sql<number>`coalesce(${scores.points}, 0)`;
  const streak = sql<number>`coalesce(${streaks.streak}, 0)`;
  const [value, tieBreak] = by === "streak" ? [streak, points] : [points, streak];
  const ranked = db.$with("ranked").as(
    db
      .select({
        userId: users.id,
        username: users.username,
        points: points.as("ranked_points"),
        streak: streak.as("ranked_streak"),
        strongest: scores.strongest,
        // The caller is kept without a score, and then comes after everyone who has one.
        scored: sql<boolean>`${value} > 0`.as("scored"),
        rank: sql<number>`(row_number() over (order by ${value} desc, ${tieBreak} desc, ${users.username}))::int`.as(
          "rank",
        ),
      })
      .from(users)
      .leftJoin(scores, eq(scores.userId, users.id))
      .leftJoin(streaks, eq(streaks.userId, users.id))
      .where(or(gt(value, 0), eq(users.id, userId))),
  );
  const rows = await db
    .with(totals, scores, days, streaks, ranked)
    .select()
    .from(ranked)
    .where(or(lte(ranked.rank, RANKS_SHOWN), eq(ranked.userId, userId)))
    .orderBy(ranked.rank);

  const describe = (row: (typeof rows)[number]) => ({
    username: row.username,
    points: row.points,
    streak: row.streak,
    strongest: row.strongest,
  });
  const you = rows.find((row) => row.userId === userId);
  return {
    players: rows
      .filter(({ scored, rank }) => scored && rank <= RANKS_SHOWN)
      .map((row) => ({ ...describe(row), rank: row.rank })),
    you: you ? { ...describe(you), rank: you.scored ? you.rank : null } : null,
  };
};
