import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { testClient } from "hono/testing";

import type { AppType } from "../src/app";
import { createApp } from "../src/app";
import { createBookshelf } from "../src/bookshelf";
import { IDEAS } from "../src/challenges";
import type { Idea } from "../src/challenges";
import { friendChallenges, friends, ledger, sessions, unlocks, users } from "../src/db/schema";
import { CHALLENGES_DAILY, CHALLENGES_PAID_DAILY, LAST_SECONDS } from "../src/economy";
import type { Live, LiveChallenge } from "../src/live";
import type { Ai } from "../src/sarvam";
import type { TodoText } from "../src/todo-ai";
import { hashToken } from "../src/tokens";
import { createBookSource } from "./book-source";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const unused = () => Promise.reject(new Error("not used here"));

const db = drizzle(new PGlite());
let app: AppType;
let now: Date;
let onBreak: Set<string>;
let reachable: boolean;
let received: Array<{ userId: string; challenge: LiveChallenge }>;
let ending: Array<string>;
let written: TodoText | { refusal: string };
let whileWriting: () => void;
let accepted: boolean;

const live: Live = {
  findOnBreak: async (userIds) => new Set(userIds.filter((id) => onBreak.has(id))),
  challenge: async (userId, challenge) => {
    await Bun.sleep(5);
    // A phone holds one challenge at a time, and its break is paused until that one is over.
    const took = reachable && onBreak.delete(userId);
    if (took) {
      received.push({ userId, challenge });
    }
    return took;
  },
  endSoon: (userId) => {
    ending.push(userId);
  },
  isConnected: () => true,
  agentFinished: () => undefined,
  agentStarted: () => undefined,
};
const ai: Ai = {
  speak: unused,
  translate: unused,
  writeQuiz: unused,
  listen: unused,
  nameWorkout: unused,
  unstick: unused,
  writeTodos: unused,
  readDocument: unused,
  writeTodo: async () => {
    whileWriting();
    return written;
  },
  checkPhoto: async () => {
    await Bun.sleep(5);
    return { done: accepted, reason: "Photograph the mat." };
  },
};

beforeAll(async () => {
  await migrate(db, { migrationsFolder: `${import.meta.dir}/../drizzle` });
});

beforeEach(async () => {
  await db.execute(sql`truncate ${users} cascade`);
  now = new Date("2026-12-26T06:00:00Z");
  onBreak = new Set();
  reachable = true;
  received = [];
  ending = [];
  accepted = true;
  whileWriting = () => undefined;
  written = {
    title: "Clear your desk",
    proof: "Clear the desk and photograph it.",
    currency: "health",
    due: null,
    time: null,
  };
  app = createApp(db, {
    passkeyDomain: "localhost",
    bookshelf: createBookshelf(db, createBookSource()),
    ai,
    live,
    clock: () => now,
  });
});

const api = () => testClient(app);
const signIn = async (username: string, sharing = true) => {
  const [user] = await db.insert(users).values({ username, sharing }).returning({ id: users.id });
  if (!user) {
    throw new Error("no user");
  }
  await db.insert(sessions).values({
    userId: user.id,
    tokenHash: hashToken(username),
    lastUsedAt: now,
    expiresAt: new Date("2028-01-01"),
  });
  return { id: user.id, username, headers: { Authorization: `Bearer ${username}` } };
};
type Phone = Awaited<ReturnType<typeof signIn>>;

const befriend = (one: Phone, other: Phone) =>
  db.insert(friends).values([
    { userId: one.id, friendId: other.id },
    { userId: other.id, friendId: one.id },
  ]);
/** Buys time and opens a blocked app with it. */
const takeBreak = async (phone: Phone) => {
  now = new Date(now.getTime() + 60_000);
  await db
    .insert(unlocks)
    .values({ userId: phone.id, key: crypto.randomUUID(), minutes: 10, cost: 0, createdAt: now });
  onBreak.add(phone.id);
};
/** Priya and Arjun are friends, and Arjun is on a break. */
const pair = async () => {
  const [priya, arjun] = [await signIn("priya_ai"), await signIn("arjun_r")];
  await befriend(priya, arjun);
  await takeBreak(arjun);
  return { priya, arjun };
};

const send = (
  phone: Phone,
  username: string,
  what: { idea: Idea } | { words: string } = { idea: IDEAS[0].id },
  key: string = crypto.randomUUID(),
) => api().challenges.$post({ json: { key, username, ...what } }, phone);
const expectAnswer = async (
  response: { status: number; text: () => Promise<string> },
  status: number,
  body: Record<string, string>,
) => {
  expect([response.status, await response.text()]).toEqual([status, JSON.stringify(body)]);
};
const challenge = async (from: Phone, to: Phone) => {
  const key = crypto.randomUUID();
  expect((await send(from, to.username, undefined, key)).status).toBe(200);
  return key;
};
const prove = (phone: Phone, id: string) =>
  api().challenges[":id"].photo.$post({ param: { id } }, { ...phone, init: { body: JPEG } });
const skip = (phone: Phone, id: string, ends = false) =>
  api().challenges[":id"].skip.$post({ param: { id }, json: { ends } }, phone);
const status = async (phone: Phone, id: string) =>
  (await api().challenges[":id"].$get({ param: { id } }, phone)).json();
const coins = async (phone: Phone) => {
  const rows = await db.select().from(ledger).where(eq(ledger.userId, phone.id));
  return rows.map(({ currency, amount, reason }) => `${amount} ${currency} ${reason}`);
};
const listFriends = async (phone: Phone) => (await api().friends.$get({}, phone)).json();
const breaks = async (phone: Phone) => (await api().friends.breaks.$get({}, phone)).json();

describe("who is on a break", () => {
  test("friends see it, and strangers and the other way round do not", async () => {
    const { priya, arjun } = await pair();
    const stranger = await signIn("kabir");
    expect(await breaks(priya)).toEqual({ onBreak: ["arjun_r"] });
    expect(await breaks(arjun)).toEqual({ onBreak: [] });
    expect(await breaks(stranger)).toEqual({ onBreak: [] });
  });

  test("sharing is off until it is turned on", async () => {
    const [priya, arjun] = [await signIn("priya_ai"), await signIn("arjun_r", false)];
    const [fresh] = await db.insert(users).values({ username: "new_here" }).returning();
    expect(fresh?.sharing).toBe(false);
    await befriend(priya, arjun);
    await takeBreak(arjun);
    expect(await breaks(priya)).toEqual({ onBreak: [] });
    await expectAnswer(await send(priya, "arjun_r"), 409, { error: "not_on_break" });

    expect((await api().sharing.$put({ json: { on: true } }, arjun)).status).toBe(200);
    expect(await listFriends(arjun)).toMatchObject({ sharing: true });
    expect(await breaks(priya)).toEqual({ onBreak: ["arjun_r"] });
  });

  test("someone who is muted cannot tell", async () => {
    const { priya, arjun } = await pair();
    const mute = (muted: boolean) =>
      api().friends[":username"].mute.$put({ param: { username: "priya_ai" }, json: { muted } }, arjun);
    expect((await mute(true)).status).toBe(200);
    expect(await breaks(priya)).toEqual({ onBreak: [] });
    // The same answer as for someone who is not on a break.
    await expectAnswer(await send(priya, "arjun_r"), 409, { error: "not_on_break" });
    expect((await listFriends(priya)).friends).toEqual([
      { username: "arjun_r", streak: 0, muted: false, challengesLeft: CHALLENGES_DAILY, sent: null },
    ]);
    expect((await listFriends(arjun)).friends).toMatchObject([{ username: "priya_ai", muted: true }]);
    await mute(false);
    expect((await send(priya, "arjun_r")).status).toBe(200);
  });
});

describe("sending", () => {
  test("a ready-made challenge arrives with who sent it", async () => {
    const { priya, arjun } = await pair();
    const id = await challenge(priya, arjun);
    const { title, proof, currency } = IDEAS[0];
    // Exact, so nothing else about a person can slip out.
    expect(received).toEqual([
      {
        userId: arjun.id,
        challenge: { id, from: "priya_ai", title, proof, currency, reward: 1, lastSeconds: LAST_SECONDS },
      },
    ]);
  });

  test("their own words go through the AI", async () => {
    const { priya } = await pair();
    const response = await send(priya, "arjun_r", { words: "clean that desk" });
    await expectAnswer(response, 200, { title: "Clear your desk" });
    expect(received[0]?.challenge).toMatchObject({ title: "Clear your desk", currency: "health" });
  });

  test("the AI can refuse, and then nothing is used up", async () => {
    const { priya } = await pair();
    written = { refusal: "That could hurt someone." };
    await expectAnswer(await send(priya, "arjun_r", { words: "jump off the roof" }), 422, {
      error: "refused",
      reason: "That could hurt someone.",
    });
    expect(received).toEqual([]);
    expect((await listFriends(priya)).friends).toMatchObject([{ challengesLeft: CHALLENGES_DAILY }]);
  });

  test("a break that ends while the AI is writing is left alone", async () => {
    const { priya } = await pair();
    whileWriting = () => onBreak.clear();
    await expectAnswer(await send(priya, "arjun_r", { words: "clean that desk" }), 409, {
      error: "not_on_break",
    });
    expect(received).toEqual([]);
  });

  test("needs a friend who is on a break", async () => {
    const { arjun } = await pair();
    const stranger = await signIn("kabir");
    await expectAnswer(await send(stranger, "arjun_r"), 404, { error: "not_found" });
    await expectAnswer(await send(arjun, "priya_ai"), 409, { error: "not_on_break" });
    const { status: refused } = await app.request("/challenges", {
      method: "POST",
      headers: { ...arjun.headers, "Content-Type": "application/json" },
      body: JSON.stringify({ key: crypto.randomUUID(), username: "priya_ai", idea: "no_such_idea" }),
    });
    expect(refused).toBe(400);
  });

  test("the same break can be interrupted again once the last challenge is over", async () => {
    const { priya, arjun } = await pair();
    const kabir = await signIn("kabir");
    await befriend(kabir, arjun);
    const first = await challenge(priya, arjun);
    await expectAnswer(await send(kabir, "arjun_r"), 409, { error: "not_on_break" });
    await skip(arjun, first);
    onBreak.add(arjun.id);
    await challenge(kabir, arjun);
    expect(received).toHaveLength(2);
  });

  test("two at the same moment leave one", async () => {
    const { priya, arjun } = await pair();
    const kabir = await signIn("kabir");
    await befriend(kabir, arjun);
    const statuses = await Promise.all(
      [priya, kabir].map(async (phone) => (await send(phone, "arjun_r")).status),
    );
    expect(statuses.toSorted((one, other) => one - other)).toEqual([200, 409]);
    expect(received).toHaveLength(1);
  });

  test("a third one in a day is refused, and midnight in India resets it", async () => {
    const { priya, arjun } = await pair();
    for (let sent = 0; sent < CHALLENGES_DAILY; sent += 1) {
      await skip(arjun, await challenge(priya, arjun));
      await takeBreak(arjun);
    }
    expect((await listFriends(priya)).friends).toMatchObject([{ challengesLeft: 0 }]);
    await expectAnswer(await send(priya, "arjun_r"), 429, { error: "daily_limit" });
    now = new Date("2026-12-26T18:31:00Z");
    expect((await send(priya, "arjun_r")).status).toBe(200);
  });

  test("a phone that does not answer uses nothing up", async () => {
    const { priya } = await pair();
    reachable = false;
    await expectAnswer(await send(priya, "arjun_r"), 409, { error: "not_on_break" });
    expect(await db.select().from(friendChallenges)).toEqual([]);
    reachable = true;
    expect((await send(priya, "arjun_r")).status).toBe(200);
  });

  test("a retry sends it once", async () => {
    const { priya } = await pair();
    const key = crypto.randomUUID();
    const tries = await Promise.all([1, 2].map(() => send(priya, "arjun_r", undefined, key)));
    expect(tries.map((response) => response.status)).toEqual([200, 200]);
    expect((await send(priya, "arjun_r", undefined, key)).status).toBe(200);
    expect(received).toHaveLength(1);
  });
});

describe("doing it", () => {
  test("pays both people once", async () => {
    const { priya, arjun } = await pair();
    const id = await challenge(priya, arjun);
    expect(await status(arjun, id)).toEqual({ status: "open" });
    const results = await Promise.all([prove(arjun, id), prove(arjun, id)]);
    for (const response of results) {
      expect(await response.json()).toEqual({ done: true, earned: 1 });
    }
    expect(await (await prove(arjun, id)).json()).toEqual({ done: true, earned: 1 });
    const coin = `1 ${IDEAS[0].currency} challenge`;
    expect([await coins(priya), await coins(arjun)]).toEqual([[coin], [coin]]);
    expect(await status(arjun, id)).toEqual({ status: "done" });
    expect((await listFriends(priya)).friends).toMatchObject([
      { challengesLeft: CHALLENGES_DAILY - 1, sent: "done" },
    ]);
  });

  test("a refused photo can be tried again", async () => {
    const { priya, arjun } = await pair();
    const id = await challenge(priya, arjun);
    accepted = false;
    expect(await (await prove(arjun, id)).json()).toEqual({ done: false, reason: "Photograph the mat." });
    expect((await listFriends(priya)).friends).toMatchObject([{ sent: "open" }]);
    accepted = true;
    expect(await (await prove(arjun, id)).json()).toEqual({ done: true, earned: 1 });
  });

  test("each person is only paid for the first few in a day", async () => {
    const arjun = await signIn("arjun_r");
    const senders: Array<Phone> = [];
    for (let index = 0; index <= CHALLENGES_PAID_DAILY; index += 1) {
      const sender = await signIn(`friend_${index}`);
      senders.push(sender);
      await befriend(sender, arjun);
      await takeBreak(arjun);
      const id = await challenge(sender, arjun);
      const earned = index < CHALLENGES_PAID_DAILY ? 1 : 0;
      expect(await (await prove(arjun, id)).json()).toEqual({ done: true, earned });
    }
    expect(await coins(arjun)).toHaveLength(CHALLENGES_PAID_DAILY);
    // Their own limit has not been reached.
    const last = senders.at(-1);
    expect(last && (await coins(last))).toHaveLength(1);
  });

  test("nobody else can finish, skip or look at it", async () => {
    const { priya, arjun } = await pair();
    const id = await challenge(priya, arjun);
    expect((await prove(priya, id)).status).toBe(404);
    expect((await skip(priya, id)).status).toBe(404);
    expect(await status(priya, id)).toEqual({ error: "not_found" });
    expect(await coins(priya)).toEqual([]);
  });

  test("not after skipping, and not after midnight", async () => {
    const { priya, arjun } = await pair();
    const first = await challenge(priya, arjun);
    await skip(arjun, first);
    await expectAnswer(await prove(arjun, first), 409, { error: "over" });
    await takeBreak(arjun);
    const second = await challenge(priya, arjun);
    now = new Date("2026-12-26T18:31:00Z");
    expect(await status(arjun, second)).toEqual({ status: "skipped" });
    await expectAnswer(await prove(arjun, second), 409, { error: "over" });
    expect(await coins(arjun)).toEqual([]);
  });
});

describe("skipping", () => {
  test("the sender hears about it, and doing it first wins", async () => {
    const { priya, arjun } = await pair();
    const id = await challenge(priya, arjun);
    await prove(arjun, id);
    expect(await (await skip(arjun, id)).json()).toEqual({ status: "done" });
    await takeBreak(arjun);
    const other = await challenge(priya, arjun);
    expect(await (await skip(arjun, other)).json()).toEqual({ status: "skipped" });
    expect((await listFriends(priya)).friends).toMatchObject([{ sent: "skipped" }]);
  });

  test("a break with too little left ends soon after, once", async () => {
    const { priya, arjun } = await pair();
    const id = await challenge(priya, arjun);
    await skip(arjun, id, true);
    await skip(arjun, id, true);
    expect(ending).toEqual([arjun.id]);
  });
});

test("the ready-made ones pay a coin that a to-do can pay", async () => {
  const { priya } = await pair();
  const { ideas, reward } = await (await api().challenges.$get({}, priya)).json();
  expect(reward).toBe(1);
  expect(ideas.map(({ id }) => id)).toEqual(IDEAS.map(({ id }) => id));
  expect(ideas.map(({ currency }) => currency)).not.toContain("charisma");
});
