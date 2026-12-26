import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { testClient } from "hono/testing";

import type { AppType } from "../src/app";
import { createApp } from "../src/app";
import { createBookshelf } from "../src/bookshelf";
import { ledger, sessions, users } from "../src/db/schema";
import { MATHS_LEVELS } from "../src/economy";
import type { MathsLevel } from "../src/economy";
import { createProblems } from "../src/problems";
import { hashToken } from "../src/tokens";
import { createBookSource } from "./book-source";

const COUNTDOWN_MS = 3000;

const db = drizzle(new PGlite());
let app: AppType;
let now: Date;

beforeAll(async () => {
  await migrate(db, { migrationsFolder: `${import.meta.dir}/../drizzle` });
});

beforeEach(async () => {
  await db.execute(sql`truncate ${users} cascade`);
  now = new Date("2026-12-26T06:00:00Z");
  app = createApp(db, {
    passkeyDomain: "localhost",
    bookshelf: createBookshelf(db, createBookSource()),
    clock: () => now,
  });
});

const api = () => testClient(app).maths;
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

const tryStart = (phone: Phone, level: MathsLevel, key: string = crypto.randomUUID()) =>
  api().$post({ json: { key, level } }, phone);
const start = async (phone: Phone, level: MathsLevel = "easy", key?: string) => {
  const response = await tryStart(phone, level, key);
  if (response.status !== 200) {
    throw new Error(`no round: ${response.status}`);
  }
  return response.json();
};
type Round = Awaited<ReturnType<typeof start>>;

/** Every right answer, with the first few skipped. */
const answersTo = ({ problems }: Round, skipped = 0) =>
  problems.map(({ answer }, index) => (index < skipped ? null : answer));
const tryFinish = (phone: Phone, id: string, answers: Array<number | null>) =>
  api()[":id"].finish.$post({ param: { id }, json: { answers } }, phone);
const finish = async (phone: Phone, round: Round, answers = answersTo(round)) => {
  const response = await tryFinish(phone, round.id, answers);
  if (response.status !== 200) {
    throw new Error(`not finished: ${response.status}`);
  }
  return response.json();
};
/** Lets the countdown and then this many seconds go by. */
const wait = (seconds: number) => {
  now = new Date(now.getTime() + COUNTDOWN_MS + seconds * 1000);
};
const play = async (phone: Phone, level: MathsLevel, seconds: number, skipped = 0) => {
  const round = await start(phone, level);
  wait(seconds);
  return finish(phone, round, answersTo(round, skipped));
};
const overview = async (phone: Phone) => {
  const response = await api().$get({}, phone);
  if (response.status !== 200) {
    throw new Error(`no overview: ${response.status}`);
  }
  return response.json();
};
const coins = async (phone: Phone) => {
  const rows = await db.select().from(ledger).where(eq(ledger.userId, phone.id));
  return rows.map(({ currency, amount, reason }) => `${amount} ${currency} ${reason}`);
};

/** Works out the text again, multiplying and dividing before adding and subtracting. */
const solve = (text: string) => {
  const [first = "", second, third, operator, last] = text.split(" ");
  const [a, b] = [Number(first), Number(third)];
  const value =
    second === "+"
      ? a + b
      : second === "−"
        ? a - b
        : second === "×"
          ? a * b
          : second === "÷"
            ? a / b
            : Number.NaN;
  if (operator === undefined) {
    return value;
  }
  return operator === "+" ? value + Number(last) : value - Number(last);
};

describe("problems", () => {
  test.each(MATHS_LEVELS)("%s rounds have ten different problems with whole answers", (level) => {
    for (let round = 0; round < 300; round += 1) {
      const problems = createProblems(level);
      expect(new Set(problems.map(({ text }) => text)).size).toBe(10);
      for (const { text, answer } of problems) {
        expect(solve(text)).toBe(answer);
        expect(Number.isInteger(answer) && answer >= 0).toBe(true);
      }
    }
  });

  test("easy stays within 100", () => {
    for (const { text, answer } of Array.from({ length: 100 }, () => createProblems("easy")).flat()) {
      expect(text).toMatch(/^\d+ [+−] \d+$/);
      expect(Math.max(answer, ...(text.match(/\d+/g) ?? []).map(Number))).toBeLessThanOrEqual(100);
    }
  });
});

describe("coins", () => {
  test.each([
    ["easy", 29.9, 2],
    ["easy", 30, 1],
    ["medium", 59.9, 3],
    ["medium", 60, 2],
    ["hard", 119.9, 4],
    ["hard", 120, 3],
  ] as const)("%s in %d seconds pays %d", async (level, seconds, earned) => {
    const phone = await signIn();
    expect(await play(phone, level, seconds)).toMatchObject({ solved: 10, timeMs: seconds * 1000, earned });
    expect(await coins(phone)).toEqual([`${earned} mind maths`]);
  });

  test("a skip adds five seconds, which can cost the fast bonus", async () => {
    const phone = await signIn();
    expect(await play(phone, "easy", 19, 2)).toMatchObject({ solved: 8, timeMs: 29_000, earned: 2 });
    expect(await play(phone, "easy", 20, 2)).toMatchObject({ solved: 8, timeMs: 30_000, earned: 1 });
  });

  test("fewer than eight solved pays nothing and sets no best time", async () => {
    const phone = await signIn();
    expect(await play(phone, "easy", 5, 3)).toMatchObject({ solved: 7, earned: 0, newBest: false });
    expect(await coins(phone)).toEqual([]);
    expect((await overview(phone)).levels[0]?.best).toBeNull();
  });

  test("a wrong answer counts as a skip", async () => {
    const phone = await signIn();
    const round = await start(phone);
    wait(10);
    const answers = answersTo(round).map((answer, index) => (index === 0 ? (answer ?? 0) + 1 : answer));
    expect(await finish(phone, round, answers)).toMatchObject({ solved: 9, timeMs: 15_000 });
  });

  test("finishing during the countdown never gives a negative time", async () => {
    const phone = await signIn();
    expect(await finish(phone, await start(phone))).toMatchObject({ timeMs: 0 });
  });

  test("a retry gets the same result and is not paid again", async () => {
    const phone = await signIn();
    const round = await start(phone);
    wait(20);
    const first = await finish(phone, round);
    wait(60);
    expect(await finish(phone, round, answersTo(round, 10))).toEqual(first);
    expect(await coins(phone)).toEqual(["2 mind maths"]);
  });

  test("finishing twice at the same moment pays once", async () => {
    const phone = await signIn();
    const round = await start(phone);
    wait(20);
    const [first, second] = await Promise.all([finish(phone, round), finish(phone, round)]);
    expect(first).toEqual(second);
    expect(await coins(phone)).toHaveLength(1);
  });
});

describe("rounds", () => {
  test("the sixth round of the day is refused, and the limit resets at midnight in India", async () => {
    const phone = await signIn();
    for (const level of ["easy", "medium", "hard", "easy", "medium"] as const) {
      await start(phone, level);
    }
    expect((await overview(phone)).rounds).toEqual({ left: 0, limit: 5 });
    now = new Date("2026-12-26T18:29:00Z");
    expect((await tryStart(phone, "easy")).status).toBe(429);
    now = new Date("2026-12-26T18:31:00Z");
    expect((await tryStart(phone, "easy")).status).toBe(200);
    expect((await overview(phone)).rounds.left).toBe(4);
  });

  test("two starts at the same moment do not get past the limit", async () => {
    const phone = await signIn();
    for (let count = 0; count < 4; count += 1) {
      await start(phone);
    }
    const started = await Promise.all([tryStart(phone, "easy"), tryStart(phone, "hard")]);
    expect(started.map(({ status }) => Number(status)).toSorted((a, b) => a - b)).toEqual([200, 429]);
  });

  test("a retried start gives the same round and uses up only one", async () => {
    const phone = await signIn();
    const key = crypto.randomUUID();
    const [first, second] = await Promise.all([start(phone, "hard", key), start(phone, "hard", key)]);
    expect(second).toEqual(first);
    expect((await overview(phone)).rounds.left).toBe(4);
  });

  test("nobody can finish someone else's round", async () => {
    const [mine, other] = [await signIn(), await signIn("someone_else")];
    const round = await start(mine);
    wait(10);
    expect((await tryFinish(other, round.id, answersTo(round))).status).toBe(404);
    expect(await coins(other)).toEqual([]);
    expect((await finish(mine, round)).earned).toBe(2);
  });

  test("the answers have to fit the round", async () => {
    const phone = await signIn();
    const { id } = await start(phone);
    for (const answers of [[1], Array<number>(10).fill(-1), Array<number>(10).fill(1.5)]) {
      expect(Number((await tryFinish(phone, id, answers)).status)).toBe(400);
    }
  });

  test("it needs an account", async () => {
    expect(Number((await api().$get()).status)).toBe(401);
  });
});

test("a round can still be finished weeks later", async () => {
  const phone = await signIn();
  expect(await play(phone, "easy", 40 * 24 * 60 * 60)).toMatchObject({ solved: 10, earned: 1 });
});

test("each level keeps its own best time", async () => {
  const phone = await signIn();
  expect((await play(phone, "easy", 25)).newBest).toBe(true);
  expect((await play(phone, "easy", 26)).newBest).toBe(false);
  expect((await play(phone, "easy", 24)).newBest).toBe(true);
  expect((await play(phone, "hard", 90)).newBest).toBe(true);
  const { levels } = await overview(phone);
  expect(levels.map(({ level, best }) => [level, best])).toEqual([
    ["easy", 24_000],
    ["medium", null],
    ["hard", 90_000],
  ]);
});
