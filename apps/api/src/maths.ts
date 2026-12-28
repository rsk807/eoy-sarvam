import { and, count, eq, gte, isNotNull, min } from "drizzle-orm";

import { getRewardMultiplier } from "./agent";
import type { Database } from "./db";
import { ledger, mathsRounds } from "./db/schema";
import type { MathsLevel } from "./economy";
import {
  MATHS_COUNTDOWN_SECONDS,
  MATHS_LEVELS,
  MATHS_PASS,
  MATHS_PROBLEMS,
  MATHS_REWARDS,
  MATHS_ROUNDS_DAILY,
  MATHS_SKIP_SECONDS,
  dayOf,
} from "./economy";
import { createProblems } from "./problems";
import { lockUser } from "./wallet";

type Round = typeof mathsRounds.$inferSelect;

const countLeft = async (db: Database, userId: string, day: string) => {
  const [row] = await db
    .select({ used: count() })
    .from(mathsRounds)
    .where(and(eq(mathsRounds.userId, userId), eq(mathsRounds.day, day)));
  return Math.max(0, MATHS_ROUNDS_DAILY - (row?.used ?? 0));
};

/** The best time for each level. Rounds with too few solved do not count. */
const findBests = async (db: Database, userId: string) => {
  const rows = await db
    .select({ level: mathsRounds.level, best: min(mathsRounds.timeMs) })
    .from(mathsRounds)
    .where(
      and(
        eq(mathsRounds.userId, userId),
        isNotNull(mathsRounds.finishedAt),
        gte(mathsRounds.solved, MATHS_PASS),
      ),
    )
    .groupBy(mathsRounds.level);
  const bests: Record<MathsLevel, number | null> = { easy: null, medium: null, hard: null };
  for (const { level, best } of rows) {
    bests[level] = best;
  }
  return bests;
};

export const getMaths = async (db: Database, userId: string, now: Date) => {
  const [left, bests] = await Promise.all([countLeft(db, userId, dayOf(now)), findBests(db, userId)]);
  return {
    rounds: { left, limit: MATHS_ROUNDS_DAILY },
    problems: MATHS_PROBLEMS,
    levels: MATHS_LEVELS.map((level) => ({ level, ...MATHS_REWARDS[level], best: bests[level] })),
  };
};

const describeRound = ({ id, level, problems }: Round) => ({
  id,
  level,
  problems,
  countdownSeconds: MATHS_COUNTDOWN_SECONDS,
  skipSeconds: MATHS_SKIP_SECONDS,
});

/** Uses up one of today's rounds. Undefined when there are none left. */
export const startMaths = (
  db: Database,
  userId: string,
  { key, level }: { key: string; level: MathsLevel },
  now: Date,
) =>
  db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const [repeated] = await tx
      .select()
      .from(mathsRounds)
      .where(and(eq(mathsRounds.userId, userId), eq(mathsRounds.key, key)));
    if (repeated) {
      return describeRound(repeated);
    }
    const day = dayOf(now);
    if ((await countLeft(tx, userId, day)) === 0) {
      return undefined;
    }
    const [started] = await tx
      .insert(mathsRounds)
      .values({ userId, key, level, problems: createProblems(level), day, startedAt: now })
      .returning();
    if (!started) {
      throw new Error("The round was not saved");
    }
    return describeRound(started);
  });

/** Checks the answers and pays once. A retry gets the same result. */
export const finishMaths = (
  db: Database,
  userId: string,
  id: string,
  answers: Array<number | null>,
  now: Date,
) =>
  db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const [round] = await tx
      .select()
      .from(mathsRounds)
      .where(and(eq(mathsRounds.id, id), eq(mathsRounds.userId, userId)));
    if (!round) {
      return undefined;
    }
    const { level, problems } = round;
    const { coins, fastCoins, fastSeconds } = MATHS_REWARDS[level];
    const describe = async (result: {
      solved: number;
      timeMs: number;
      earned: number;
      newBest: boolean;
    }) => ({
      ...result,
      level,
      problems: problems.length,
      pass: MATHS_PASS,
      fast: { coins: fastCoins, seconds: fastSeconds },
      wasFast: result.earned > 0 && result.timeMs < fastSeconds * 1000,
      rounds: { left: await countLeft(tx, userId, dayOf(now)), limit: MATHS_ROUNDS_DAILY },
    });
    if (round.finishedAt) {
      return describe({
        solved: round.solved ?? 0,
        timeMs: round.timeMs ?? 0,
        earned: round.earned ?? 0,
        newBest: round.newBest ?? false,
      });
    }

    const solved = problems.filter(({ answer }, index) => answers[index] === answer).length;
    const playedMs = now.getTime() - round.startedAt.getTime() - MATHS_COUNTDOWN_SECONDS * 1000;
    const timeMs = Math.max(0, playedMs) + (problems.length - solved) * MATHS_SKIP_SECONDS * 1000;
    const passed = solved >= MATHS_PASS;
    const reward = timeMs < fastSeconds * 1000 ? fastCoins : coins;
    const earned = passed ? reward * (await getRewardMultiplier(tx, userId, now)) : 0;
    const best = (await findBests(tx, userId))[level];
    const newBest = passed && (best === null || timeMs < best);
    await tx
      .update(mathsRounds)
      .set({ finishedAt: now, solved, timeMs, earned, newBest })
      .where(eq(mathsRounds.id, id));
    if (earned > 0) {
      await tx.insert(ledger).values({
        userId,
        currency: "mind",
        amount: earned,
        reason: "maths",
        key: `maths:${id}`,
        day: dayOf(now),
        createdAt: now,
      });
    }
    return describe({ solved, timeMs, earned, newBest });
  });
