import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { testClient } from "hono/testing";

import type { AppType } from "../src/app";
import { createApp } from "../src/app";
import { createBookshelf } from "../src/bookshelf";
import { DAILY_TASK_IDS, pickDaily } from "../src/daily";
import type { DailyTaskId } from "../src/daily";
import { ledger, sessions, todos, users } from "../src/db/schema";
import { DAILY_BONUS, DAILY_GLASSES, DAILY_TASKS, addDays } from "../src/economy";
import { hashToken } from "../src/tokens";
import { createBookSource } from "./book-source";

const TODAY = "2026-12-25";
const TOMORROW = "2026-12-26";

const db = drizzle(new PGlite());
let app: AppType;
let now: Date;

beforeAll(async () => {
  await migrate(db, { migrationsFolder: `${import.meta.dir}/../drizzle` });
});

beforeEach(async () => {
  await db.execute(sql`truncate ${users} cascade`);
  now = new Date(`${TODAY}T06:00:00Z`);
  app = createApp(db, {
    passkeyDomain: "localhost",
    bookshelf: createBookshelf(db, createBookSource()),
    clock: () => now,
  });
});

const signIn = async (username = "sarvam_dev") => {
  const [user] = await db.insert(users).values({ username }).returning({ id: users.id });
  if (!user) {
    throw new Error("no user");
  }
  await db.insert(sessions).values({
    userId: user.id,
    tokenHash: hashToken(username),
    lastUsedAt: now,
    expiresAt: new Date("2028-01-01"),
  });
  return { id: user.id, headers: { Authorization: `Bearer ${username}` } };
};
type Phone = Awaited<ReturnType<typeof signIn>>;

const get = async (phone: Phone) => {
  const response = await testClient(app).daily.$get({}, phone);
  if (response.status !== 200) {
    throw new Error(`no daily tasks: ${response.status}`);
  }
  return response.json();
};
const claim = async (phone: Phone) => (await testClient(app).daily.bonus.$post({}, phone)).status;
const doneOf = async (phone: Phone) =>
  Object.fromEntries((await get(phone)).tasks.map(({ id, done }) => [id, done]));

/** Does a task as many times as it needs, on the day of the clock unless told otherwise. */
const finish = async (
  phone: Phone,
  id: DailyTaskId,
  day = TODAY,
  times = id === "water" ? DAILY_GLASSES : 1,
) => {
  const at = new Date(`${day}T12:00:00+05:30`);
  if (id === "todo") {
    await db.insert(todos).values({
      userId: phone.id,
      title: "Clean desk",
      proof: "A clean desk",
      currency: "mind",
      due: day,
      savedAt: at,
      doneAt: at,
      earned: 0,
    });
    return;
  }
  await db.insert(ledger).values(
    Array.from({ length: times }, () => ({
      userId: phone.id,
      currency: "mind" as const,
      amount: 1,
      reason: id,
      key: crypto.randomUUID(),
      day,
      createdAt: at,
    })),
  );
};
const finishAll = async (phone: Phone, day = TODAY) => {
  for (const id of pickDaily(day, phone.id)) {
    await finish(phone, id, day);
  }
};
const bonuses = (phone: Phone) =>
  db
    .select({ currency: ledger.currency, amount: ledger.amount, key: ledger.key, day: ledger.day })
    .from(ledger)
    .where(and(eq(ledger.userId, phone.id), eq(ledger.reason, "daily")));

describe("which tasks", () => {
  test("three different ones, and none of yesterday's, whoever it is and whatever the day", () => {
    const seen = new Set<string>();
    for (let person = 0; person < DAILY_TASK_IDS.length; person += 1) {
      const userId = `${person.toString(16).padStart(8, "0")}-0000-4000-8000-000000000000`;
      let yesterday: Array<DailyTaskId> = [];
      for (let ahead = 0; ahead < 400; ahead += 1) {
        const picked = pickDaily(addDays(TODAY, ahead), userId);
        expect(new Set(picked).size).toBe(DAILY_TASKS);
        expect(picked.filter((id) => yesterday.includes(id))).toEqual([]);
        for (const id of picked) {
          seen.add(id);
        }
        yesterday = picked;
      }
    }
    expect([...seen].toSorted()).toEqual([...DAILY_TASK_IDS].toSorted());
  });

  test("the same all day, and new ones at midnight in India", async () => {
    const phone = await signIn();
    const idsAt = async (time: string) => {
      now = new Date(time);
      const { day, tasks } = await get(phone);
      return { day, ids: tasks.map(({ id }) => id) };
    };
    const first = await idsAt(`${TODAY}T00:00:00+05:30`);
    expect(first).toEqual({ day: TODAY, ids: pickDaily(TODAY, phone.id) });
    expect(await idsAt(`${TODAY}T23:59:59+05:30`)).toEqual(first);
    const next = await idsAt(`${TOMORROW}T00:00:00+05:30`);
    expect(next).toEqual({ day: TOMORROW, ids: pickDaily(TOMORROW, phone.id) });
    expect(next.ids).not.toEqual(first.ids);
  });

  test("only for somebody who is signed in", async () => {
    expect((await app.request("/daily")).status).toBe(401);
    expect((await app.request("/daily/bonus", { method: "POST" })).status).toBe(401);
  });
});

describe("progress", () => {
  test("every kind of task ticks itself off, on any day it is picked", async () => {
    const phone = await signIn();
    for (const id of DAILY_TASK_IDS) {
      let day = TODAY;
      while (!pickDaily(day, phone.id).includes(id)) {
        day = addDays(day, 1);
      }
      now = new Date(`${day}T13:00:00+05:30`);
      await db.delete(ledger);
      await db.delete(todos);
      expect((await doneOf(phone))[id]).toBe(0);
      await finish(phone, id, day);
      const { tasks } = await get(phone);
      for (const task of tasks) {
        expect(task.done).toBe(task.id === id ? task.target : 0);
      }
    }
  });

  test("water counts glass by glass and stops at the target", async () => {
    const phone = await signIn();
    let day = TODAY;
    while (!pickDaily(day, phone.id).includes("water")) {
      day = addDays(day, 1);
    }
    now = new Date(`${day}T13:00:00+05:30`);
    await finish(phone, "water", day, 2);
    expect((await doneOf(phone))["water"]).toBe(2);
    await finish(phone, "water", day, 4);
    expect((await doneOf(phone))["water"]).toBe(DAILY_GLASSES);
  });

  test("yesterday, tomorrow and other people do not count", async () => {
    const phone = await signIn();
    const friend = await signIn("friend_dev");
    for (const id of DAILY_TASK_IDS) {
      await finish(phone, id, addDays(TODAY, -1));
      await finish(phone, id, TOMORROW);
      await finish(friend, id);
    }
    expect(Object.values(await doneOf(phone))).toEqual([0, 0, 0]);
    expect(await claim(phone)).toBe(409);
    expect(await bonuses(phone)).toEqual([]);
  });
});

describe("the bonus", () => {
  test("two of three pay nothing, and the third one makes it", async () => {
    const phone = await signIn();
    const [first, second, third] = pickDaily(TODAY, phone.id);
    if (!first || !second || !third) {
      throw new Error("not three tasks");
    }
    await finish(phone, first);
    await finish(phone, second);
    expect(await claim(phone)).toBe(409);
    expect(await bonuses(phone)).toEqual([]);
    await finish(phone, third);
    expect((await get(phone)).bonus).toEqual({ ...DAILY_BONUS, paid: false });
    expect(await claim(phone)).toBe(200);
    expect((await get(phone)).bonus.paid).toBe(true);
    expect(await bonuses(phone)).toEqual([
      { currency: DAILY_BONUS.currency, amount: DAILY_BONUS.coins, key: `daily:${TODAY}`, day: TODAY },
    ]);
  });

  test("asked again, or twice at once, it still pays once", async () => {
    const phone = await signIn();
    await finishAll(phone);
    expect(await Promise.all([claim(phone), claim(phone)])).toEqual([200, 200]);
    expect(await claim(phone)).toBe(200);
    expect(await bonuses(phone)).toHaveLength(1);
  });

  test("yesterday's three are gone after midnight, and the next day pays again", async () => {
    const phone = await signIn();
    await finishAll(phone);
    now = new Date(`${TOMORROW}T00:00:00+05:30`);
    expect(await claim(phone)).toBe(409);
    expect(await bonuses(phone)).toEqual([]);

    now = new Date(`${TODAY}T23:59:59+05:30`);
    expect(await claim(phone)).toBe(200);
    now = new Date(`${TOMORROW}T13:00:00+05:30`);
    expect((await get(phone)).bonus.paid).toBe(false);
    await finishAll(phone, TOMORROW);
    expect(await claim(phone)).toBe(200);
    expect((await bonuses(phone)).map(({ day }) => day).toSorted()).toEqual([TODAY, TOMORROW]);
  });
});
