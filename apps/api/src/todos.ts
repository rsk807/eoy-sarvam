import { and, count, desc, eq, gte, isNotNull, isNull, or } from "drizzle-orm";

import { getRewardMultiplier } from "./agent";
import type { Database } from "./db";
import { ledger, todos } from "./db/schema";
import { TODOS_PAID_DAILY, TODO_MAX_DAYS, TODO_REWARDS, addDays, dayOf, timeOf } from "./economy";
import type { Language } from "./languages";
import { withinLimit } from "./reading";
import type { Ai } from "./sarvam";
import { shareWork } from "./share-work";
import { lockUser } from "./wallet";

/** How long a finished to-do stays on the list. */
const DONE_SHOWN_MS = 30 * 24 * 60 * 60_000;

const draftFields = {
  id: todos.id,
  title: todos.title,
  proof: todos.proof,
  currency: todos.currency,
  due: todos.due,
};

const mine = (userId: string, id: string) => and(eq(todos.userId, userId), eq(todos.id, id));

const find = async (tx: Database, userId: string, id: string) => {
  const [found] = await tx.select().from(todos).where(mine(userId, id));
  return found;
};

const rewardFor = (due: string, today: string, paid: number) => {
  if (paid >= TODOS_PAID_DAILY) {
    return 0;
  }
  return today <= due ? TODO_REWARDS.onTime : TODO_REWARDS.late;
};

const countPaid = async (db: Database, userId: string, day: string) => {
  const [row] = await db
    .select({ paid: count() })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), eq(ledger.day, day), eq(ledger.reason, "todo")));
  return row?.paid ?? 0;
};

/** What they said, and the language to answer in. */
type Said = { words: string; language: Language };

type Proof =
  | { ok: true; result: { done: true; earned: number } | { done: false; reason: string } }
  | { ok: false; error: "not_found" | "daily_limit" };

const failed = <Problem>(problem: Problem) => ({ ok: false, problem }) as const;

export const createTodos = (db: Database, ai: Ai | undefined) => {
  const shareCheck = shareWork<Proof>();

  const requireAi = () => {
    if (!ai) {
      throw new Error("There is no Sarvam key");
    }
    return ai;
  };

  /** Open to-dos and the ones finished today. */
  const listOthers = async (userId: string, today: string) => {
    const rows = await db
      .select({ title: todos.title, doneAt: todos.doneAt })
      .from(todos)
      .where(
        and(
          eq(todos.userId, userId),
          isNotNull(todos.savedAt),
          or(isNull(todos.doneAt), gte(todos.doneAt, new Date(`${today}T00:00:00+05:30`))),
        ),
      );
    return rows.map(({ title }) => title);
  };

  /** Pays at most once for each to-do, and for a few of them each day. */
  const complete = (userId: string, id: string, now: Date) =>
    db.transaction(async (tx) => {
      await lockUser(tx, userId);
      const todo = await find(tx, userId, id);
      if (!todo) {
        return { ok: false, error: "not_found" } as const;
      }
      if (todo.doneAt) {
        return { ok: true, result: { done: true, earned: todo.earned ?? 0 } } as const;
      }
      const day = dayOf(now);
      const reward = rewardFor(todo.due, day, await countPaid(tx, userId, day));
      const earned = reward * (await getRewardMultiplier(tx, userId, now));
      await tx.update(todos).set({ doneAt: now, earned }).where(eq(todos.id, id));
      if (earned > 0) {
        await tx.insert(ledger).values({
          userId,
          currency: todo.currency,
          amount: earned,
          reason: "todo",
          key: `todo:${id}`,
          day,
          createdAt: now,
        });
      }
      return { ok: true, result: { done: true, earned } } as const;
    });

  return {
    list: async (userId: string, now: Date) => {
      const today = dayOf(now);
      const [rows, used] = await Promise.all([
        db
          .select({ ...draftFields, doneAt: todos.doneAt, earned: todos.earned })
          .from(todos)
          .where(
            and(
              eq(todos.userId, userId),
              isNotNull(todos.savedAt),
              or(isNull(todos.doneAt), gte(todos.doneAt, new Date(now.getTime() - DONE_SHOWN_MS))),
            ),
          )
          .orderBy(desc(todos.doneAt), todos.due, todos.createdAt),
        countPaid(db, userId, today),
      ]);
      return {
        today,
        lastDue: addDays(today, TODO_MAX_DAYS),
        rewards: TODO_REWARDS,
        paid: { used, limit: TODOS_PAID_DAILY },
        todos: rows.map(({ doneAt, earned, ...todo }) => ({
          ...todo,
          doneOn: doneAt ? dayOf(doneAt) : null,
          /** What it paid, or its normal reward. */
          reward: doneAt ? (earned ?? 0) : rewardFor(todo.due, today, used),
        })),
      };
    },

    draft: async (userId: string, said: Said, now: Date) => {
      const today = dayOf(now);
      const others = await listOthers(userId, today);
      const written = await withinLimit(db, userId, "todo", now, () =>
        requireAi().writeTodo({ ...said, today, clock: timeOf(now), others }),
      );
      if (written === "limit") {
        return failed({ error: "daily_limit" } as const);
      }
      if ("refusal" in written) {
        return failed({ error: "refused", reason: written.refusal } as const);
      }
      const { title, proof, currency, time } = written;
      const last = addDays(today, TODO_MAX_DAYS);
      // Without a date, a time that has passed means tomorrow.
      const heard = written.due ?? (time && time <= timeOf(now) ? addDays(today, 1) : today);
      const due = heard < today ? today : heard > last ? last : heard;
      const draft = await db.transaction(async (tx) => {
        await lockUser(tx, userId);
        await tx.delete(todos).where(and(eq(todos.userId, userId), isNull(todos.savedAt)));
        const [added] = await tx
          .insert(todos)
          .values({ userId, title, proof, currency, due, createdAt: now })
          .returning(draftFields);
        return added;
      });
      if (!draft) {
        throw new Error("The draft was not saved");
      }
      // The phone keeps the time and sends the reminder.
      return { ok: true, draft: { ...draft, time } } as const;
    },

    /** The coin stays the same, or people would ask for the one that buys the most time. */
    change: async (
      userId: string,
      id: string,
      { time: picked, ...said }: Said & { time?: string | undefined },
      now: Date,
    ) => {
      const todo = await find(db, userId, id);
      if (!todo) {
        return failed({ error: "not_found" } as const);
      }
      if (todo.savedAt) {
        return failed({ error: "already_saved" } as const);
      }
      const today = dayOf(now);
      const others = await listOthers(userId, today);
      const previous = { title: todo.title, proof: todo.proof, due: todo.due, time: picked ?? null };
      const written = await withinLimit(db, userId, "todo", now, () =>
        requireAi().writeTodo({ ...said, today, clock: timeOf(now), others, previous }),
      );
      if (written === "limit") {
        return failed({ error: "daily_limit" } as const);
      }
      if ("refusal" in written) {
        return failed({ error: "refused", reason: written.refusal } as const);
      }
      const { title, proof, time } = written;
      const due =
        written.due && written.due >= today && written.due <= addDays(today, TODO_MAX_DAYS)
          ? written.due
          : todo.due;
      // It may have been saved while the AI was writing.
      const [draft] = await db
        .update(todos)
        .set({ title, proof, due })
        .where(and(mine(userId, id), isNull(todos.savedAt)))
        .returning(draftFields);
      return draft
        ? ({ ok: true, draft: { ...draft, time } } as const)
        : failed({ error: "already_saved" } as const);
    },

    /** Returns what went wrong, if anything. Saving again changes nothing. */
    save: async (userId: string, id: string, due: string, now: Date) => {
      const today = dayOf(now);
      // A retry can arrive after midnight, when the date it asks for has passed.
      if ((await find(db, userId, id))?.savedAt) {
        return undefined;
      }
      if (due < today || due > addDays(today, TODO_MAX_DAYS)) {
        return "bad_due" as const;
      }
      const [saved] = await db
        .update(todos)
        .set({ due, savedAt: now })
        .where(and(mine(userId, id), isNull(todos.savedAt)))
        .returning({ id: todos.id });
      return saved || (await find(db, userId, id)) ? undefined : ("not_found" as const);
    },

    remove: async (userId: string, id: string) => {
      const [removed] = await db
        .delete(todos)
        .where(and(mine(userId, id), isNull(todos.doneAt)))
        .returning({ id: todos.id });
      if (removed) {
        return undefined;
      }
      return (await find(db, userId, id)) ? ("already_done" as const) : ("not_found" as const);
    },

    prove: async (userId: string, id: string, jpeg: Buffer, language: Language, now: Date) => {
      const todo = await find(db, userId, id);
      if (!todo) {
        return { ok: false, error: "not_found" } as const;
      }
      if (!todo.savedAt) {
        return { ok: false, error: "not_saved" } as const;
      }
      if (todo.doneAt) {
        return { ok: true, result: { done: true, earned: todo.earned ?? 0 } } as const;
      }
      // A retry while the first photo is still being checked waits for that answer.
      return shareCheck(id, async () => {
        const verdict = await withinLimit(db, userId, "photo", now, () =>
          requireAi().checkPhoto(todo, jpeg, language),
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
