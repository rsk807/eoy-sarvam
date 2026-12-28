import { and, count, desc, eq, gt, gte, lte, sql } from "drizzle-orm";

import { getRewardMultiplier } from "./agent";
import type { Database } from "./db";
import { ledger, unlocks, users } from "./db/schema";
import type { Balances, BreakMinutes, Currency } from "./economy";
import {
  CALLS_PAID_DAILY,
  CALL_REWARD,
  COIN_PRICES,
  EMERGENCY_MINUTES,
  WATER_DAILY_CAP,
  WATER_REWARD,
  WATER_WAIT_SECONDS,
  dayOf,
} from "./economy";

export const lockUser = (tx: Database, userId: string) =>
  tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");

export const getBalances = async (db: Database, userId: string) => {
  const rows = await db
    .select({ currency: ledger.currency, total: sql<number>`sum(${ledger.amount})::int` })
    .from(ledger)
    .where(eq(ledger.userId, userId))
    .groupBy(ledger.currency);
  const balances: Balances = { mind: 0, health: 0, strength: 0, charisma: 0 };
  for (const row of rows) {
    balances[row.currency] = row.total;
  }
  return balances;
};

export const countGlasses = async (db: Database, userId: string, day: string) => {
  const [row] = await db
    .select({ glasses: count() })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), eq(ledger.day, day), eq(ledger.reason, "water")));
  return row?.glasses ?? 0;
};

export const getActiveDays = async (db: Database, userId: string) => {
  const rows = await db
    .selectDistinct({ day: ledger.day })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), gt(ledger.amount, 0)))
    .orderBy(desc(ledger.day));
  return rows.map((row) => row.day);
};

export const getRecentEarnings = (db: Database, userId: string) =>
  db
    .select({ id: ledger.id, reason: ledger.reason, currency: ledger.currency, amount: ledger.amount })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), gt(ledger.amount, 0)))
    .orderBy(desc(ledger.createdAt))
    .limit(5);

export const getEarnedBetween = async (db: Database, userId: string, from: Date, to: Date) => {
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${ledger.amount}), 0)::int` })
    .from(ledger)
    .where(
      and(
        eq(ledger.userId, userId),
        gt(ledger.amount, 0),
        gte(ledger.createdAt, from),
        lte(ledger.createdAt, to),
      ),
    );
  return row?.total ?? 0;
};

/** Seconds until the next glass counts, or 0 when it does already. */
export const getWaterWait = async (db: Database, userId: string, now: Date) => {
  const [last] = await db
    .select({ at: ledger.createdAt })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), eq(ledger.reason, "water")))
    .orderBy(desc(ledger.createdAt))
    .limit(1);
  const passed = last ? (now.getTime() - last.at.getTime()) / 1000 : WATER_WAIT_SECONDS;
  return Math.max(0, Math.ceil(WATER_WAIT_SECONDS - passed));
};

/** Every glass is counted, but only the first few each day earn Health. Returns nothing when it is too soon. */
export const logWater = (db: Database, userId: string, key: string, now: Date) =>
  db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const day = dayOf(now);
    const glasses = await countGlasses(tx, userId, day);
    const [known] = await tx
      .select({ earned: ledger.amount })
      .from(ledger)
      .where(and(eq(ledger.userId, userId), eq(ledger.key, key)));
    if (known) {
      return { earned: known.earned, glasses };
    }
    if ((await getWaterWait(tx, userId, now)) > 0) {
      return undefined;
    }
    const earned =
      glasses < WATER_DAILY_CAP ? WATER_REWARD * (await getRewardMultiplier(tx, userId, now)) : 0;
    await tx
      .insert(ledger)
      .values({ userId, currency: "health", amount: earned, reason: "water", key, day, createdAt: now });
    return { earned, glasses: glasses + 1 };
  });

export const countPaidCalls = async (db: Database, userId: string, day: string) => {
  const [row] = await db
    .select({ paid: count() })
    .from(ledger)
    .where(
      and(eq(ledger.userId, userId), eq(ledger.day, day), eq(ledger.reason, "call"), gt(ledger.amount, 0)),
    );
  return row?.paid ?? 0;
};

/** The same key always gets the same coins back, so the phone can ask again after a lost answer. */
export const logCall = (db: Database, userId: string, key: string, now: Date) =>
  db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const day = dayOf(now);
    const paid = await countPaidCalls(tx, userId, day);
    const [known] = await tx
      .select({ amount: ledger.amount })
      .from(ledger)
      .where(and(eq(ledger.userId, userId), eq(ledger.key, key), eq(ledger.reason, "call")));
    if (known) {
      return { earned: known.amount, paid, limit: CALLS_PAID_DAILY };
    }
    const earned = paid < CALLS_PAID_DAILY ? CALL_REWARD * (await getRewardMultiplier(tx, userId, now)) : 0;
    await tx
      .insert(ledger)
      .values({ userId, currency: "charisma", amount: earned, reason: "call", key, day, createdAt: now });
    return { earned, paid: paid + (earned > 0 ? 1 : 0), limit: CALLS_PAID_DAILY };
  });

export const findUnlock = async (db: Database, userId: string, key: string) => {
  const [unlock] = await db
    .select({ minutes: unlocks.minutes, cost: unlocks.cost })
    .from(unlocks)
    .where(and(eq(unlocks.userId, userId), eq(unlocks.key, key)));
  return unlock;
};

type BuyInput = {
  key: string;
  minutes: BreakMinutes;
  /** The different coins it is paid with. */
  coins: Array<Currency>;
  /** All coins together. */
  expectedCost: number;
};

export const buyUnlock = (db: Database, userId: string, input: BuyInput, now: Date) =>
  db.transaction(async (tx) => {
    // One purchase at a time for each user, so two taps cannot spend the same coins.
    await lockUser(tx, userId);
    const repeated = await findUnlock(tx, userId, input.key);
    if (repeated) {
      return { ok: true, unlock: repeated } as const;
    }

    const parts = input.coins.map((currency) => ({ currency, price: COIN_PRICES[currency] }));
    const cost = parts.reduce((sum, { price }) => sum + price, 0);
    // The price may have changed since the phone showed it. Never charge more than the user agreed to.
    if (cost !== input.expectedCost) {
      return { ok: false, error: "price_changed" } as const;
    }
    const balances = await getBalances(tx, userId);
    if (parts.some(({ currency, price }) => balances[currency] < price)) {
      return { ok: false, error: "not_enough_coins" } as const;
    }

    const unlock = { minutes: input.minutes, cost };
    await tx.insert(unlocks).values({ ...unlock, userId, key: input.key, createdAt: now });
    await tx.insert(ledger).values(
      parts.map(({ currency, price }) => ({
        userId,
        currency,
        amount: -price,
        reason: "unlock" as const,
        key: `${input.key}:${currency}`,
        day: dayOf(now),
        createdAt: now,
      })),
    );
    return { ok: true, unlock } as const;
  });

const emergencyKey = (now: Date) => `emergency:${dayOf(now)}`;

export const hasEmergencyPass = async (db: Database, userId: string, now: Date) =>
  (await findUnlock(db, userId, emergencyKey(now))) === undefined;

/** Free, once a day. The unique key does the counting. */
export const takeEmergencyPass = async (db: Database, userId: string, now: Date) => {
  const taken = await db
    .insert(unlocks)
    .values({ userId, key: emergencyKey(now), minutes: EMERGENCY_MINUTES, cost: 0, createdAt: now })
    .onConflictDoNothing()
    .returning({ minutes: unlocks.minutes });
  return taken[0];
};
