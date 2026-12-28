import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { testClient } from "hono/testing";

import { createApp } from "../src/app";
import type { AppType } from "../src/app";
import { createBookshelf } from "../src/bookshelf";
import { IDEAS } from "../src/challenges";
import { agentSessions, friends, laptops, sessions, unlocks, users } from "../src/db/schema";
import { AGENT_ALERTS_DAILY, AGENT_GAP_MS, AGENT_TIMEOUT_MS } from "../src/economy";
import type { FinishedRun, Live } from "../src/live";
import { hashToken } from "../src/tokens";
import { createBookSource } from "./book-source";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const db = drizzle(new PGlite());

let app: AppType;
let now: Date;
let connected: boolean;
let told: Array<{ userId: string } & ({ run: FinishedRun } | { started: true })>;
let waiting: Array<{ at: number; task: () => Promise<void> }>;

const live: Live = {
  // Everyone is connected and on a break, so only the sharing setting keeps friends from hearing about it.
  findOnBreak: async (userIds) => new Set(userIds),
  challenge: async () => true,
  endSoon: () => undefined,
  isConnected: () => connected,
  agentFinished: (userId, run) => {
    told.push({ userId, run });
  },
  agentStarted: (userId) => {
    told.push({ userId, started: true });
  },
};

beforeAll(async () => {
  await migrate(db, { migrationsFolder: `${import.meta.dir}/../drizzle` });
});

beforeEach(async () => {
  await db.execute(sql`truncate ${users} cascade`);
  now = new Date("2026-12-26T06:00:00Z");
  connected = true;
  told = [];
  waiting = [];
  app = createApp(db, {
    passkeyDomain: "localhost",
    bookshelf: createBookshelf(db, createBookSource()),
    live,
    clock: () => now,
    later: (ms, task) => {
      waiting.push({ at: now.getTime() + ms, task });
    },
  });
});

/** Moves the clock, and runs what was waiting at the moment it was waiting for. */
const advance = async (ms: number) => {
  const end = now.getTime() + ms;
  for (const next of waiting.filter(({ at }) => at <= end)) {
    waiting.splice(waiting.indexOf(next), 1);
    now = new Date(next.at);
    await next.task();
  }
  now = new Date(end);
};

const api = () => testClient(app);
const bearer = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });
const signIn = async (username: string, sharing = false) => {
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
  return { id: user.id, ...bearer(username) };
};
const pair = async (userId: string, name: string) => {
  await db.insert(laptops).values({ userId, name, tokenHash: hashToken(name) });
  return bearer(name);
};
type Bearer = ReturnType<typeof bearer>;
const report = async (laptop: Bearer, status: "working" | "idle") => {
  expect((await api().agent.status.$post({ json: { status } }, laptop)).status).toBe(200);
};
const run = async (laptop: Bearer, ms: number) => {
  await report(laptop, "working");
  await advance(ms);
  await report(laptop, "idle");
};
const start = async () => {
  const phone = await signIn("arjun_r");
  return { phone, laptop: await pair(phone.id, "MacBook") };
};
const alerts = () => told.flatMap((message) => ("run" in message ? [message.run] : []));
const lengths = () => alerts().map(({ seconds }) => seconds / 60);
const getMe = async (phone: Bearer) => {
  const response = await api().me.$get({}, phone);
  if (response.status !== 200) {
    throw new Error(`/me failed: ${response.status}`);
  }
  return response.json();
};

test("a long run is announced once, a minute after it ended", async () => {
  const { phone, laptop } = await start();
  await run(laptop, 14 * MINUTE);
  const endedAt = now.toISOString();
  await advance(AGENT_GAP_MS - 1);
  expect(alerts()).toEqual([]);
  await advance(1);
  expect(told).toEqual([
    { userId: phone.id, started: true },
    { userId: phone.id, run: { id: expect.any(String), seconds: 14 * 60, endedAt } },
  ]);
});

test("the wait does not make a short run long enough", async () => {
  const { laptop } = await start();
  await run(laptop, 5 * MINUTE - SECOND);
  await advance(5 * MINUTE);
  expect(alerts()).toEqual([]);
  await run(laptop, 5 * MINUTE);
  await advance(AGENT_GAP_MS);
  expect(lengths()).toEqual([5]);
});

test("a second idle does nothing", async () => {
  const { laptop } = await start();
  await run(laptop, 6 * MINUTE);
  await advance(10 * SECOND);
  await report(laptop, "idle");
  expect(waiting).toHaveLength(1);
  await advance(5 * MINUTE);
  expect(lengths()).toEqual([6]);
});

test("work that starts again within a minute continues the run", async () => {
  const { phone, laptop } = await start();
  await run(laptop, 10 * MINUTE);
  expect((await getMe(phone)).rewardMultiplier).toBe(1);
  await advance(30 * SECOND);
  await report(laptop, "working");
  expect((await getMe(phone)).rewardMultiplier).toBe(2);
  // It stops again before the first wait is over, and that wait must not announce it.
  await advance(10 * SECOND);
  await report(laptop, "idle");
  await advance(AGENT_GAP_MS - SECOND);
  expect(alerts()).toEqual([]);
  await advance(SECOND);
  expect(alerts()).toMatchObject([{ seconds: 10 * 60 + 40 }]);
  expect(await db.select().from(agentSessions)).toHaveLength(1);
});

test("after a whole minute it is a new run, and the phone hears that work started", async () => {
  const { laptop } = await start();
  await run(laptop, 10 * MINUTE);
  await advance(AGENT_GAP_MS);
  await report(laptop, "working");
  await report(laptop, "working");
  expect(told.map((message) => "started" in message)).toEqual([true, false, true]);
  expect(await db.select().from(agentSessions)).toHaveLength(2);
});

test("nothing is said while another laptop works, and then the last run counts", async () => {
  const { phone, laptop } = await start();
  const other = await pair(phone.id, "ThinkPad");
  await report(laptop, "working");
  await advance(2 * MINUTE);
  await report(other, "working");
  await advance(8 * MINUTE);
  await report(laptop, "idle");
  await advance(2 * MINUTE);
  expect(alerts()).toEqual([]);
  await report(other, "idle");
  await advance(AGENT_GAP_MS);
  expect(lengths()).toEqual([10]);
});

test("two laptops that stop together give one alert, about the run on the screen", async () => {
  const { phone, laptop } = await start();
  const other = await pair(phone.id, "ThinkPad");
  // The one that starts first also stops last.
  await report(laptop, "working");
  await advance(3 * MINUTE);
  await run(other, 9 * MINUTE);
  await advance(20 * SECOND);
  await report(laptop, "idle");
  await advance(5 * MINUTE);
  expect(alerts()).toMatchObject([{ seconds: 12 * 60 + 20 }]);
  expect((await getMe(phone)).recap).toMatchObject({
    laptop: "MacBook",
    seconds: 12 * 60 + 20,
    endedAt: alerts()[0]?.endedAt,
  });
});

test("a silent laptop did not finish, also when an idle arrives later", async () => {
  const { laptop } = await start();
  await report(laptop, "working");
  await advance(10 * MINUTE);
  await report(laptop, "working");
  await advance(AGENT_TIMEOUT_MS);
  await report(laptop, "idle");
  await advance(5 * MINUTE);
  expect(alerts()).toEqual([]);
});

test("the ninth alert in a day stays away, until midnight in India", async () => {
  const { laptop } = await start();
  for (let count = 0; count <= AGENT_ALERTS_DAILY; count += 1) {
    await run(laptop, 6 * MINUTE);
    await advance(2 * MINUTE);
  }
  expect(alerts()).toHaveLength(AGENT_ALERTS_DAILY);
  await advance(Date.parse("2026-12-27T00:00:00+05:30") - now.getTime());
  await run(laptop, 6 * MINUTE);
  await advance(AGENT_GAP_MS);
  expect(alerts()).toHaveLength(AGENT_ALERTS_DAILY + 1);
});

test("without a phone nothing is sent, saved or counted", async () => {
  const { laptop } = await start();
  connected = false;
  await run(laptop, 6 * MINUTE);
  await advance(AGENT_GAP_MS);
  connected = true;
  await advance(5 * MINUTE);
  expect(alerts()).toEqual([]);
  expect(await db.select({ alertedAt: agentSessions.alertedAt }).from(agentSessions)).toEqual([
    { alertedAt: null },
  ]);
});

test("the same run is never announced twice", async () => {
  const { laptop } = await start();
  await run(laptop, 6 * MINUTE);
  const [announce] = waiting;
  await advance(AGENT_GAP_MS);
  await Promise.all([announce?.task(), announce?.task()]);
  expect(alerts()).toHaveLength(1);
});

test("other people hear nothing", async () => {
  const { phone, laptop } = await start();
  await signIn("stranger");
  await run(laptop, 6 * MINUTE);
  await advance(AGENT_GAP_MS);
  expect(new Set(told.map(({ userId }) => userId))).toEqual(new Set([phone.id]));
});

test("a connected phone that does not share tells friends nothing", async () => {
  const { phone } = await start();
  const friend = await signIn("priya_ai", true);
  await db.insert(friends).values([
    { userId: phone.id, friendId: friend.id },
    { userId: friend.id, friendId: phone.id },
  ]);
  await db.insert(unlocks).values({ userId: phone.id, key: "break", minutes: 10, cost: 0, createdAt: now });
  const getBreaks = async () => (await api().friends.breaks.$get({}, friend)).json();
  const challenge = () =>
    api().challenges.$post(
      { json: { key: crypto.randomUUID(), username: "arjun_r", idea: IDEAS[0].id } },
      friend,
    );
  expect(await getBreaks()).toEqual({ onBreak: [] });
  expect((await challenge()).status).toBe(409);
  // The same phone shows up once they turn sharing on.
  await db.update(users).set({ sharing: true }).where(eq(users.id, phone.id));
  expect(await getBreaks()).toEqual({ onBreak: ["arjun_r"] });
  expect((await challenge()).status).toBe(200);
});
