import { and, eq, isNull } from "drizzle-orm";

import { getRewardMultiplier } from "./agent";
import type { Database } from "./db";
import { gymSessions, ledger } from "./db/schema";
import { GYM_MAX_MINUTES, GYM_MIN_MINUTES, GYM_REWARD, dayOf } from "./economy";
import type { Language } from "./languages";
import { withinLimit } from "./reading";
import type { Ai } from "./sarvam";
import { shareWork } from "./share-work";
import { lockUser } from "./wallet";

/** What the photo has to show. The same for everyone, so nobody can talk the AI into another photo. */
const PROOF =
  "Photograph the gym, your equipment, your mat or the space you trained in. Any one of these is enough, also when it is not what the title names.";

type Session = typeof gymSessions.$inferSelect;

const payKey = (day: string) => `gym:${day}`;

const secondsSince = ({ startedAt }: Session, now: Date) =>
  Math.max(0, Math.floor((now.getTime() - startedAt.getTime()) / 1000));

const isOver = (session: Session, now: Date) => secondsSince(session, now) >= GYM_MAX_MINUTES * 60;

const find = async (tx: Database, userId: string, id: string) => {
  const [found] = await tx
    .select()
    .from(gymSessions)
    .where(and(eq(gymSessions.userId, userId), eq(gymSessions.id, id)));
  return found;
};

const findOpen = async (tx: Database, userId: string) => {
  const [found] = await tx
    .select()
    .from(gymSessions)
    .where(and(eq(gymSessions.userId, userId), isNull(gymSessions.doneAt)));
  return found;
};

const wasPaid = async (tx: Database, userId: string, day: string) => {
  const [paid] = await tx
    .select({ id: ledger.id })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), eq(ledger.key, payKey(day))));
  return paid !== undefined;
};

/** The phone's clock can be wrong, so it only hears how many seconds have passed. */
const show = (session: Session, now: Date) => ({ id: session.id, seconds: secondsSince(session, now) });

const accepted = (session: Session, doneAt: Date) => ({
  done: true as const,
  earned: session.earned ?? 0,
  workout: session.workout ?? "",
  minutes: Math.floor(secondsSince(session, doneAt) / 60),
});

type Proof =
  | { ok: true; result: ReturnType<typeof accepted> | { done: false; reason: string } }
  | { ok: false; problem: { error: "not_found" | "daily_limit" } };

const failed = <Problem>(problem: Problem) => ({ ok: false, problem }) as const;

export const createGym = (db: Database, ai: Ai | undefined) => {
  const shareCheck = shareWork<Proof>();

  const requireAi = () => {
    if (!ai) {
      throw new Error("There is no Sarvam key");
    }
    return ai;
  };

  /** Pays for the day it is accepted, at most once a day. */
  const complete = (userId: string, id: string, now: Date) =>
    db.transaction(async (tx): Promise<Proof> => {
      await lockUser(tx, userId);
      const session = await find(tx, userId, id);
      if (!session) {
        return failed({ error: "not_found" });
      }
      if (session.doneAt) {
        return { ok: true, result: accepted(session, session.doneAt) };
      }
      const day = dayOf(now);
      const [paid] = await tx
        .insert(ledger)
        .values({
          userId,
          currency: "strength",
          amount: GYM_REWARD * (await getRewardMultiplier(tx, userId, now)),
          reason: "gym",
          key: payKey(day),
          day,
          createdAt: now,
        })
        .onConflictDoNothing()
        .returning({ amount: ledger.amount });
      const earned = paid?.amount ?? 0;
      await tx.update(gymSessions).set({ doneAt: now, earned }).where(eq(gymSessions.id, id));
      return { ok: true, result: accepted({ ...session, earned }, now) };
    });

  return {
    /** The session is there until it is done or replaced, so the phone can say that it ran too long. */
    get: async (userId: string, now: Date) => {
      const [paidToday, session] = await Promise.all([wasPaid(db, userId, dayOf(now)), findOpen(db, userId)]);
      return {
        reward: GYM_REWARD,
        minMinutes: GYM_MIN_MINUTES,
        maxMinutes: GYM_MAX_MINUTES,
        paidToday,
        session: session ? show(session, now) : null,
      };
    },

    /** Starts one, or returns the one that is running. Undefined when today's is paid. */
    start: (userId: string, now: Date) =>
      db.transaction(async (tx) => {
        await lockUser(tx, userId);
        const open = await findOpen(tx, userId);
        if (open && !isOver(open, now)) {
          return show(open, now);
        }
        if (await wasPaid(tx, userId, dayOf(now))) {
          return undefined;
        }
        if (open) {
          await tx.delete(gymSessions).where(eq(gymSessions.id, open.id));
        }
        const [started] = await tx.insert(gymSessions).values({ userId, startedAt: now }).returning();
        if (!started) {
          throw new Error("The gym session was not saved");
        }
        return show(started, now);
      }),

    /** Returns what went wrong, if anything. */
    end: async (userId: string, id: string) => {
      const [ended] = await db
        .delete(gymSessions)
        .where(and(eq(gymSessions.userId, userId), eq(gymSessions.id, id), isNull(gymSessions.doneAt)))
        .returning({ id: gymSessions.id });
      if (ended) {
        return undefined;
      }
      return (await find(db, userId, id)) ? ("already_done" as const) : ("not_found" as const);
    },

    /** Keeps only the AI's short line, so their own words never reach the photo check. */
    log: async (userId: string, id: string, said: { words: string; language: Language }, now: Date) => {
      const session = await find(db, userId, id);
      if (!session) {
        return failed({ error: "not_found" } as const);
      }
      if (session.doneAt) {
        return { ok: true, workout: session.workout ?? "" } as const;
      }
      if (isOver(session, now)) {
        return failed({ error: "over" } as const);
      }
      const written = await withinLimit(db, userId, "workout", now, () => requireAi().nameWorkout(said));
      if (written === "limit") {
        return failed({ error: "daily_limit" } as const);
      }
      if ("refusal" in written) {
        return failed({ error: "refused", reason: written.refusal } as const);
      }
      // It may have ended while the AI was reading.
      const [saved] = await db
        .update(gymSessions)
        .set({ workout: written.workout })
        .where(and(eq(gymSessions.id, id), isNull(gymSessions.doneAt)))
        .returning({ id: gymSessions.id });
      return saved
        ? ({ ok: true, workout: written.workout } as const)
        : failed({ error: "not_found" } as const);
    },

    prove: async (userId: string, id: string, jpeg: Buffer, language: Language, now: Date) => {
      const session = await find(db, userId, id);
      if (!session) {
        return failed({ error: "not_found" } as const);
      }
      if (session.doneAt) {
        return { ok: true, result: accepted(session, session.doneAt) } as const;
      }
      if (isOver(session, now)) {
        return failed({ error: "over" } as const);
      }
      const secondsLeft = GYM_MIN_MINUTES * 60 - secondsSince(session, now);
      if (secondsLeft > 0) {
        return failed({ error: "too_early", secondsLeft } as const);
      }
      const { workout } = session;
      if (workout === null) {
        return failed({ error: "no_log" } as const);
      }
      // A retry while the first photo is still being checked waits for that answer.
      return shareCheck(id, async () => {
        const verdict = await withinLimit(db, userId, "photo", now, () =>
          requireAi().checkPhoto({ title: workout, proof: PROOF }, jpeg, language),
        );
        if (verdict === "limit") {
          return failed({ error: "daily_limit" });
        }
        return verdict.done
          ? complete(userId, id, now)
          : { ok: true, result: { done: false, reason: verdict.reason } };
      });
    },
  };
};
