import { and, eq, gt, gte, lt, lte, sql } from "drizzle-orm";

import type { Database } from "./db";
import { ledger, unlocks, users } from "./db/schema";
import type { Balances } from "./economy";
import { CURRENCIES, addDays, cardWeekOf, dayOf, streakOf } from "./economy";
import { getActiveDays } from "./wallet";

/** When a day starts in India. */
const startOf = (day: string) => new Date(`${day}T00:00:00+05:30`);

const getEarned = (db: Database, userId: string, from: string, to: string) =>
  db
    .select({
      day: ledger.day,
      currency: ledger.currency,
      total: sql<number>`sum(${ledger.amount})::int`,
    })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), gt(ledger.amount, 0), gte(ledger.day, from), lte(ledger.day, to)))
    .groupBy(ledger.day, ledger.currency);

/** The emergency pass costs nothing, and nobody earned it. */
const getMinutes = async (db: Database, userId: string, from: Date, before: Date) => {
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${unlocks.minutes}), 0)::int` })
    .from(unlocks)
    .where(
      and(
        eq(unlocks.userId, userId),
        gt(unlocks.cost, 0),
        gte(unlocks.createdAt, from),
        lt(unlocks.createdAt, before),
      ),
    );
  return row?.total ?? 0;
};

/** The numbers on the weekly card. There is no week before the first Sunday evening of an account. */
export const getWeek = async (db: Database, userId: string, now: Date) => {
  const { from, isNew } = cardWeekOf(now);
  const to = addDays(from, 6);
  const nextMonday = addDays(from, 7);
  const [user] = await db.select({ createdAt: users.createdAt }).from(users).where(eq(users.id, userId));
  if (!user || dayOf(user.createdAt) > to) {
    return { week: null, isNew: false };
  }

  const [earned, minutes, activeDays] = await Promise.all([
    getEarned(db, userId, from, to),
    getMinutes(db, userId, startOf(from), startOf(nextMonday)),
    getActiveDays(db, userId),
  ]);
  const coins: Balances = { mind: 0, health: 0, strength: 0, charisma: 0 };
  const perDay = new Map<string, number>();
  for (const { day, currency, total } of earned) {
    coins[currency] += total;
    perDay.set(day, (perDay.get(day) ?? 0) + total);
  }
  const most = Math.max(...CURRENCIES.map((currency) => coins[currency]));
  const isOver = dayOf(now) > to;
  return {
    week: {
      /** Picks the design of the card. A username can change, and this cannot. */
      userId,
      from,
      to,
      /** Coins earned on each day, from Monday to Sunday. */
      days: Array.from({ length: 7 }, (_, index) => perDay.get(addDays(from, index)) ?? 0),
      minutes,
      // Seen from the next Monday, a Sunday without a task ends the streak, and later days do not count.
      streak: isOver
        ? streakOf(
            activeDays.filter((day) => day < nextMonday),
            startOf(nextMonday),
          )
        : streakOf(activeDays, now),
      topCoin: most > 0 ? (CURRENCIES.find((currency) => coins[currency] === most) ?? null) : null,
    },
    isNew,
  };
};
