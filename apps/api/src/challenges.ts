import { and, asc, count, desc, eq, inArray, isNull } from "drizzle-orm";

import type { Database } from "./db";
import { friendChallenges, friends, ledger, unlocks, users } from "./db/schema";
import { CHALLENGES_DAILY, CHALLENGES_PAID_DAILY, CHALLENGE_REWARD, LAST_SECONDS, dayOf } from "./economy";
import type { TODO_CURRENCIES } from "./economy";
import { ENGLISH } from "./languages";
import type { Live } from "./live";
import { withinLimit } from "./reading";
import type { Ai } from "./sarvam";
import { shareWork } from "./share-work";

type Task = { title: string; proof: string; currency: (typeof TODO_CURRENCIES)[number] };

/** Things that take a few minutes and that one photo can prove. */
export const IDEAS = [
  {
    id: "stretch",
    title: "Roll out a mat and stretch",
    proof: "Stretch for a few minutes and photograph the mat on the floor.",
    currency: "strength",
  },
  {
    id: "water",
    title: "Finish a bottle of water",
    proof: "Drink it all and photograph the empty bottle.",
    currency: "health",
  },
  {
    id: "walk",
    title: "Walk to somewhere green",
    proof: "Go outside and photograph a tree or some plants.",
    currency: "strength",
  },
  {
    id: "write",
    title: "Write 5 lines by hand",
    proof: "Write about your day and photograph the page.",
    currency: "mind",
  },
] as const satisfies ReadonlyArray<Task & { id: string }>;

export const IDEA_IDS = IDEAS.map(({ id }) => id);
export type Idea = (typeof IDEAS)[number]["id"];

type Row = typeof friendChallenges.$inferSelect;

type Status = "open" | "done" | "skipped";

/** One that is still open at midnight counts as skipped. */
export const statusOf = (
  { doneAt, skippedAt, day }: Pick<Row, "doneAt" | "skippedAt" | "day">,
  now: Date,
): Status => (doneAt ? "done" : skippedAt || day !== dayOf(now) ? "skipped" : "open");

type Proof =
  | { ok: true; result: { done: true; earned: number } | { done: false; reason: string } }
  | { ok: false; error: "not_found" | "over" | "daily_limit" };

const failed = <Problem>(problem: Problem) => ({ ok: false, problem }) as const;

/** The friends of this user who can be challenged by them, on a break or not. */
const findOpenFriends = (db: Database, userId: string) =>
  db
    .select({ id: users.id, username: users.username })
    .from(friends)
    .innerJoin(users, eq(users.id, friends.userId))
    .where(and(eq(friends.friendId, userId), eq(friends.muted, false), eq(users.sharing, true)))
    .orderBy(asc(users.username));

const findMine = async (tx: Database, userId: string, id: string) => {
  const [found] = await tx
    .select()
    .from(friendChallenges)
    .where(and(eq(friendChallenges.userId, userId), eq(friendChallenges.id, id)));
  return found;
};

const countSent = async (tx: Database, fromUserId: string, userId: string, day: string) => {
  const [row] = await tx
    .select({ sent: count() })
    .from(friendChallenges)
    .where(
      and(
        eq(friendChallenges.fromUserId, fromUserId),
        eq(friendChallenges.userId, userId),
        eq(friendChallenges.day, day),
      ),
    );
  return row?.sent ?? 0;
};

export const createChallenges = (db: Database, ai: Ai | undefined, live: Live) => {
  const shareSend = shareWork<Awaited<ReturnType<typeof deliver>>>();
  const shareCheck = shareWork<Proof>();

  const requireAi = () => {
    if (!ai) {
      throw new Error("There is no Sarvam key");
    }
    return ai;
  };

  /** Undefined when there is no such friend. */
  const findFriend = async (userId: string, username: string) => {
    const [found] = await db
      .select({ id: users.id, sharing: users.sharing, muted: friends.muted })
      .from(friends)
      .innerJoin(users, eq(users.id, friends.userId))
      .where(and(eq(friends.friendId, userId), eq(users.username, username)));
    return found;
  };

  const writeTask = async (userId: string, words: string, now: Date) => {
    const written = await withinLimit(db, userId, "todo", now, () =>
      requireAi().writeTodo({ words, today: dayOf(now), others: [], language: ENGLISH }),
    );
    if (written === "limit") {
      return failed({ error: "ai_limit" } as const);
    }
    if ("refusal" in written) {
      return failed({ error: "refused", reason: written.refusal } as const);
    }
    const { title, proof, currency } = written;
    return { ok: true, task: { title, proof, currency } } as const;
  };

  /** Saves it before the phone hears about it, so two friends cannot interrupt the same break. */
  const add = (id: string, fromUserId: string, userId: string, task: Task, now: Date) =>
    db.transaction(async (tx) => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
      const day = dayOf(now);
      if ((await countSent(tx, fromUserId, userId, day)) >= CHALLENGES_DAILY) {
        return "daily_limit" as const;
      }
      const [latest] = await tx
        .select({ id: unlocks.id })
        .from(unlocks)
        .where(eq(unlocks.userId, userId))
        .orderBy(desc(unlocks.createdAt))
        .limit(1);
      if (!latest) {
        return "not_on_break" as const;
      }
      const { title, proof, currency } = task;
      const [added] = await tx
        .insert(friendChallenges)
        .values({ id, userId, fromUserId, unlockId: latest.id, title, proof, currency, day, createdAt: now })
        .onConflictDoNothing()
        .returning({ id: friendChallenges.id });
      return added ? undefined : ("already_challenged" as const);
    });

  const deliver = async (
    from: { id: string; username: string },
    { key, username, idea, words }: { key: string; username: string; idea?: Idea; words?: string },
    now: Date,
  ) => {
    const [repeated] = await db
      .select({ title: friendChallenges.title })
      .from(friendChallenges)
      .where(and(eq(friendChallenges.id, key), eq(friendChallenges.fromUserId, from.id)));
    if (repeated) {
      return { ok: true, title: repeated.title } as const;
    }
    const friend = await findFriend(from.id, username);
    if (!friend) {
      return failed({ error: "not_found" } as const);
    }
    // Being muted looks the same as a friend who is not on a break.
    if (!friend.sharing || friend.muted) {
      return failed({ error: "not_on_break" } as const);
    }
    if ((await countSent(db, from.id, friend.id, dayOf(now))) >= CHALLENGES_DAILY) {
      return failed({ error: "daily_limit" } as const);
    }
    const isOnBreak = async () => (await live.findOnBreak([friend.id])).has(friend.id);
    if (!(await isOnBreak())) {
      return failed({ error: "not_on_break" } as const);
    }
    const ready = IDEAS.find(({ id }) => id === idea);
    const written = ready ? ({ ok: true, task: ready } as const) : await writeTask(from.id, words ?? "", now);
    if (!written.ok) {
      return written;
    }
    // The AI takes a while, and by now they may have opened something that nobody should interrupt.
    if (!ready && !(await isOnBreak())) {
      return failed({ error: "not_on_break" } as const);
    }
    const { title, proof, currency } = written.task;
    const error = await add(key, from.id, friend.id, written.task, now);
    if (error) {
      return failed({ error } as const);
    }
    const arrived = await live.challenge(friend.id, {
      id: key,
      from: from.username,
      title,
      proof,
      currency,
      reward: CHALLENGE_REWARD,
      lastSeconds: LAST_SECONDS,
    });
    if (!arrived) {
      await db.delete(friendChallenges).where(eq(friendChallenges.id, key));
      return failed({ error: "not_on_break" } as const);
    }
    return { ok: true, title } as const;
  };

  /** Pays both people at most once, and each of them for a few a day. */
  const complete = (userId: string, id: string, now: Date): Promise<Proof> =>
    db.transaction(async (tx): Promise<Proof> => {
      const before = await findMine(tx, userId, id);
      if (!before) {
        return { ok: false, error: "not_found" };
      }
      const both = [userId, before.fromUserId];
      // Always in the same order, so two payments never wait for each other.
      await tx
        .select({ id: users.id })
        .from(users)
        .where(inArray(users.id, both))
        .orderBy(asc(users.id))
        .for("update");
      const challenge = await findMine(tx, userId, id);
      const status = challenge ? statusOf(challenge, now) : "skipped";
      if (!challenge || status === "skipped") {
        return { ok: false, error: "over" };
      }
      if (status === "done") {
        return { ok: true, result: { done: true, earned: challenge.earned ?? 0 } };
      }
      const day = dayOf(now);
      const paid = await tx
        .select({ userId: ledger.userId, times: count() })
        .from(ledger)
        .where(and(inArray(ledger.userId, both), eq(ledger.day, day), eq(ledger.reason, "challenge")))
        .groupBy(ledger.userId);
      const canEarn = (person: string) =>
        (paid.find((row) => row.userId === person)?.times ?? 0) < CHALLENGES_PAID_DAILY;
      const rows = both.flatMap((person) =>
        canEarn(person)
          ? [
              {
                userId: person,
                currency: challenge.currency,
                amount: CHALLENGE_REWARD,
                reason: "challenge" as const,
                key: `challenge:${id}`,
                day,
                createdAt: now,
              },
            ]
          : [],
      );
      if (rows.length > 0) {
        await tx.insert(ledger).values(rows);
      }
      const earned = canEarn(userId) ? CHALLENGE_REWARD : 0;
      await tx.update(friendChallenges).set({ doneAt: now, earned }).where(eq(friendChallenges.id, id));
      return { ok: true, result: { done: true, earned } };
    });

  return {
    send: (from: { id: string; username: string }, input: Parameters<typeof deliver>[1], now: Date) =>
      shareSend(`${from.id}:${input.key}`, () => deliver(from, input, now)),

    /** Usernames only. Never which app, and never how long is left. */
    getBreaks: async (userId: string) => {
      const open = await findOpenFriends(db, userId);
      const onBreak = await live.findOnBreak(open.map(({ id }) => id));
      return { onBreak: open.flatMap(({ id, username }) => (onBreak.has(id) ? [username] : [])) };
    },

    getStatus: async (userId: string, id: string, now: Date) => {
      const challenge = await findMine(db, userId, id);
      return challenge && statusOf(challenge, now);
    },

    /** Returns how it ended, because a photo may have been accepted first. */
    skip: async (userId: string, id: string, ends: boolean, now: Date) => {
      const [skipped] = await db
        .update(friendChallenges)
        .set({ skippedAt: now })
        .where(
          and(
            eq(friendChallenges.userId, userId),
            eq(friendChallenges.id, id),
            isNull(friendChallenges.doneAt),
            isNull(friendChallenges.skippedAt),
          ),
        )
        .returning({ id: friendChallenges.id });
      if (skipped) {
        if (ends) {
          live.endSoon(userId);
        }
        return "skipped" as const;
      }
      const challenge = await findMine(db, userId, id);
      return challenge && statusOf(challenge, now);
    },

    prove: async (userId: string, id: string, jpeg: Buffer, now: Date): Promise<Proof> => {
      const challenge = await findMine(db, userId, id);
      if (!challenge) {
        return { ok: false, error: "not_found" };
      }
      const status = statusOf(challenge, now);
      if (status === "skipped") {
        return { ok: false, error: "over" };
      }
      if (status === "done") {
        return { ok: true, result: { done: true, earned: challenge.earned ?? 0 } };
      }
      // A retry while the first photo is still being checked waits for that answer.
      return shareCheck(id, async () => {
        const verdict = await withinLimit(db, userId, "photo", now, () =>
          requireAi().checkPhoto(challenge, jpeg, ENGLISH),
        );
        if (verdict === "limit") {
          return { ok: false, error: "daily_limit" };
        }
        return verdict.done
          ? complete(userId, id, now)
          : { ok: true, result: { done: false, reason: verdict.reason } };
      });
    },
  };
};
