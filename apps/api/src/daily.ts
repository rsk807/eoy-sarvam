import { and, count, eq, gte, lt, sql } from "drizzle-orm";

import { getRewardMultiplier } from "./agent";
import type { Database } from "./db";
import { ledger, todos } from "./db/schema";
import {
  CALL_REWARD,
  DAILY_BONUS,
  DAILY_GLASSES,
  DAILY_TASKS,
  GYM_REWARD,
  MATHS_PASS,
  MATHS_PROBLEMS,
  READING_REWARD,
  addDays,
  dayOf,
} from "./economy";
import { lockUser } from "./wallet";

/**
 * Each day takes three in a row, so neighbours come together. Reading and its quiz are kept apart, and so are the
 * two that take the longest, the gym and the call.
 */
export const DAILY_TASK_IDS = ["read", "water", "gym", "quiz", "todo", "call", "maths"] as const;
export type DailyTaskId = (typeof DAILY_TASK_IDS)[number];

const DAY_MS = 24 * 60 * 60_000;

/** The same all day. The next day starts three further, which is never the same three. */
export const pickDaily = (day: string, userId: string): Array<DailyTaskId> => {
  const start = (Date.parse(day) / DAY_MS) * DAILY_TASKS + Number.parseInt(userId.slice(0, 8), 16);
  const picked = new Set(
    Array.from({ length: DAILY_TASKS }, (_, index) => (start + index) % DAILY_TASK_IDS.length),
  );
  return DAILY_TASK_IDS.filter((_, index) => picked.has(index));
};

const bonusKey = (day: string) => `daily:${day}`;
const startOf = (day: string) => new Date(`${day}T00:00:00+05:30`);

/** How often each task was done that day. A to-do counts even when it paid nothing, so it is not read from the ledger. */
const countDone = async (db: Database, userId: string, day: string) => {
  const rows = await db
    .select({ reason: ledger.reason, times: count(), coins: sql<number>`sum(${ledger.amount})::int` })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), eq(ledger.day, day)))
    .groupBy(ledger.reason);
  const [finished] = await db
    .select({ times: count() })
    .from(todos)
    .where(
      and(
        eq(todos.userId, userId),
        gte(todos.doneAt, startOf(day)),
        lt(todos.doneAt, startOf(addDays(day, 1))),
      ),
    );
  const timesOf = (reason: string) => rows.find((row) => row.reason === reason)?.times ?? 0;
  return {
    of: (id: DailyTaskId) => (id === "todo" ? (finished?.times ?? 0) : timesOf(id)),
    /** What the bonus paid. Undefined until then. */
    bonus: rows.find((row) => row.reason === "daily")?.coins,
  };
};

export const getDaily = async (db: Database, userId: string, now: Date) => {
  const day = dayOf(now);
  const done = await countDone(db, userId, day);
  return {
    day,
    tasks: pickDaily(day, userId).map((id) => {
      const target = id === "water" ? DAILY_GLASSES : 1;
      return { id, target, done: Math.min(done.of(id), target) };
    }),
    /** What it paid, or its normal reward. */
    bonus: {
      currency: DAILY_BONUS.currency,
      coins: done.bonus ?? DAILY_BONUS.coins,
      paid: done.bonus !== undefined,
    },
    rewards: { read: READING_REWARD, quiz: READING_REWARD, gym: GYM_REWARD, call: CALL_REWARD },
    maths: { pass: MATHS_PASS, problems: MATHS_PROBLEMS },
  };
};

/** Pays once a day, and gives the same answer when it is asked again. Undefined while a task is still open. */
export const payDailyBonus = (db: Database, userId: string, now: Date) =>
  db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const { day, tasks, bonus } = await getDaily(tx, userId, now);
    if (bonus.paid) {
      return { currency: bonus.currency, coins: bonus.coins };
    }
    if (tasks.some(({ done, target }) => done < target)) {
      return undefined;
    }
    const coins = DAILY_BONUS.coins * (await getRewardMultiplier(tx, userId, now));
    await tx.insert(ledger).values({
      userId,
      currency: DAILY_BONUS.currency,
      amount: coins,
      reason: "daily",
      key: bonusKey(day),
      day,
      createdAt: now,
    });
    return { currency: DAILY_BONUS.currency, coins };
  });
