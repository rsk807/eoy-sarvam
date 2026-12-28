import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { testClient } from "hono/testing";

import type { AppType } from "../src/app";
import { createApp } from "../src/app";
import { createBookshelf } from "../src/bookshelf";
import { ledger, sessions, unlocks, users } from "../src/db/schema";
import type { Currency } from "../src/economy";
import { hashToken } from "../src/tokens";
import { createBookSource } from "./book-source";

const db = drizzle(new PGlite());
let app: AppType;
let now: Date;

const india = (day: string, time: string) => new Date(`${day}T${time}+05:30`);
const goTo = (day: string, time = "12:00:00") => {
  now = india(day, time);
};

beforeAll(async () => {
  await migrate(db, { migrationsFolder: `${import.meta.dir}/../drizzle` });
});

beforeEach(async () => {
  await db.execute(sql`truncate ${users} cascade`);
  // The Monday after the week from 21 to 27 December.
  goTo("2026-12-28");
  app = createApp(db, {
    passkeyDomain: "localhost",
    bookshelf: createBookshelf(db, createBookSource()),
    clock: () => now,
  });
});

const signUp = async (username = "sarvam_dev", createdAt = india("2026-11-01", "12:00:00")) => {
  const [user] = await db.insert(users).values({ username, createdAt }).returning({ id: users.id });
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
type Phone = Awaited<ReturnType<typeof signUp>>;

const earn = (phone: Phone, day: string, amount = 1, currency: Currency = "health") =>
  db.insert(ledger).values({
    userId: phone.id,
    currency,
    amount,
    reason: amount > 0 ? "water" : "unlock",
    key: crypto.randomUUID(),
    day,
    createdAt: india(day, "12:00:00"),
  });
const unlock = (phone: Phone, createdAt: Date, minutes: number, currency: Currency | null = "health") =>
  db.insert(unlocks).values({
    userId: phone.id,
    key: crypto.randomUUID(),
    minutes,
    currency,
    cost: currency ? 3 : 0,
    createdAt,
  });
const read = async (phone: Phone) => {
  const response = await testClient(app).week.$get({}, phone);
  if (response.status !== 200) {
    throw new Error(`/week failed: ${response.status}`);
  }
  return response.json();
};
const readWeek = async (phone: Phone) => {
  const { week } = await read(phone);
  if (!week) {
    throw new Error("no week");
  }
  return week;
};

test("needs a signed-in user", async () => {
  expect((await app.request("/week")).status).toBe(401);
});

test("the card changes on Sunday at 6 pm in India and is new until the end of Monday", async () => {
  const phone = await signUp();
  const last = { from: "2026-12-14", to: "2026-12-20" };
  const ending = { from: "2026-12-21", to: "2026-12-27" };
  for (const [day, time, week, isNew] of [
    ["2026-12-26", "20:00:00", last, false],
    ["2026-12-27", "17:59:59", last, false],
    ["2026-12-27", "18:00:00", ending, true],
    ["2026-12-27", "23:59:59", ending, true],
    ["2026-12-28", "00:00:00", ending, true],
    ["2026-12-28", "23:59:59", ending, true],
    ["2026-12-29", "00:00:00", ending, false],
  ] as const) {
    goTo(day, time);
    expect(await read(phone)).toMatchObject({ week, isNew });
  }
});

test("has the coins of each day, and leaves out spending and the days around the week", async () => {
  const phone = await signUp();
  await earn(phone, "2026-12-20", 9);
  await earn(phone, "2026-12-21", 2);
  await earn(phone, "2026-12-21", 3, "mind");
  await earn(phone, "2026-12-24", -4);
  await earn(phone, "2026-12-27", 6);
  await earn(phone, "2026-12-28", 9);
  expect((await readWeek(phone)).days).toEqual([5, 0, 0, 0, 0, 0, 6]);
});

test("counts minutes from midnight to midnight in India, without the emergency pass", async () => {
  const phone = await signUp();
  await unlock(phone, india("2026-12-20", "23:59:59"), 100);
  await unlock(phone, india("2026-12-21", "00:00:00"), 5);
  await unlock(phone, india("2026-12-24", "12:00:00"), 2, null);
  await unlock(phone, india("2026-12-27", "23:59:59"), 10);
  await unlock(phone, india("2026-12-28", "00:00:00"), 100);
  expect((await readWeek(phone)).minutes).toBe(15);
});

test("the top coin is the one earned most this week, and a tie goes to the first", async () => {
  const phone = await signUp();
  await earn(phone, "2026-12-20", 50, "charisma");
  await earn(phone, "2026-12-22", 4, "strength");
  await earn(phone, "2026-12-23", 1, "health");
  await earn(phone, "2026-12-23", -9, "strength");
  expect((await readWeek(phone)).topCoin).toBe("strength");
  await earn(phone, "2026-12-24", 3, "health");
  expect((await readWeek(phone)).topCoin).toBe("health");
});

test("the streak ends with the week, and may have started before it", async () => {
  const phone = await signUp();
  for (let day = 18; day <= 28; day += 1) {
    await earn(phone, `2026-12-${day}`);
  }
  expect((await readWeek(phone)).streak).toBe(10);
  goTo("2026-12-30");
  expect((await readWeek(phone)).streak).toBe(10);
});

test("a missed Sunday ends the streak, but only once Sunday is over", async () => {
  const phone = await signUp();
  for (const day of ["2026-12-24", "2026-12-25", "2026-12-26"]) {
    await earn(phone, day);
  }
  goTo("2026-12-27", "19:00:00");
  expect((await readWeek(phone)).streak).toBe(3);
  goTo("2026-12-28");
  expect((await readWeek(phone)).streak).toBe(0);
});

test("a new account has no card before its first Sunday evening, and then the days before are flat", async () => {
  const phone = await signUp("new_here", india("2026-12-23", "09:00:00"));
  await earn(phone, "2026-12-23", 3);
  goTo("2026-12-27", "17:59:59");
  expect(await read(phone)).toEqual({ week: null, isNew: false });
  goTo("2026-12-27", "18:00:00");
  expect(await read(phone)).toMatchObject({ week: { days: [0, 0, 3, 0, 0, 0, 0] }, isNew: true });
});

test("somebody who signs up on Monday in India does not get a card for the week before", async () => {
  const phone = await signUp("new_here", india("2026-12-28", "00:00:00"));
  expect(await read(phone)).toEqual({ week: null, isNew: false });
  const other = await signUp("sunday_night", india("2026-12-27", "23:59:59"));
  expect((await readWeek(other)).from).toBe("2026-12-21");
});

test("a week with nothing in it has no top coin", async () => {
  expect(await readWeek(await signUp())).toEqual({
    from: "2026-12-21",
    to: "2026-12-27",
    days: [0, 0, 0, 0, 0, 0, 0],
    minutes: 0,
    streak: 0,
    topCoin: null,
  });
});

test("somebody else's coins and minutes are not on the card", async () => {
  const phone = await signUp();
  const other = await signUp("someone_else");
  await earn(other, "2026-12-27", 5);
  await unlock(other, india("2026-12-24", "12:00:00"), 10);
  expect(await readWeek(phone)).toMatchObject({ days: [0, 0, 0, 0, 0, 0, 0], minutes: 0, streak: 0 });
});
