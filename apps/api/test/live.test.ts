import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeAll, beforeEach, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import { sessions, users } from "../src/db/schema";
import { createLive } from "../src/live";
import { websocket } from "../src/socket";
import { hashToken } from "../src/tokens";

const NOW = new Date("2026-12-26T06:00:00Z");
const CHALLENGE = {
  id: "1",
  from: "priya_ai",
  title: "Stretch",
  proof: "Photograph the mat.",
  currency: "strength",
  reward: 1,
  lastSeconds: 15,
} as const;
const db = drizzle(new PGlite());
let userId: string;
let live: ReturnType<typeof createLive>;
let server: ReturnType<typeof start>;

const start = () => {
  live = createLive(db, () => NOW, { answerMs: 60, betweenMs: 5, lastMs: 20, cacheMs: 0 });
  return Bun.serve({
    port: 0,
    fetch: (request, connection) => live.connect(request, connection),
    websocket,
  });
};

beforeAll(async () => {
  await migrate(db, { migrationsFolder: `${import.meta.dir}/../drizzle` });
});
beforeEach(async () => {
  await db.execute(sql`truncate ${users} cascade`);
  const [user] = await db.insert(users).values({ username: "arjun_r" }).returning({ id: users.id });
  userId = user?.id ?? "";
  await db.insert(sessions).values({
    userId,
    tokenHash: hashToken("token"),
    lastUsedAt: NOW,
    expiresAt: new Date("2028-01-01"),
  });
  server = start();
});
afterEach(() => server.stop(true));

type Message = { id: number; type: "left" | "challenge" | "end" | "agentFinished" | "agentStarted" };
/** A phone that answers each message with what `reply` returns, or not at all. */
const open = async (reply: (message: Message) => object | undefined) => {
  const messages: Array<Message> = [];
  const socket = new WebSocket(`ws://localhost:${server.port}/live`, {
    headers: { Authorization: "Bearer token" },
  });
  socket.addEventListener("message", ({ data }) => {
    const message: Message = JSON.parse(String(data));
    messages.push(message);
    const answer = reply(message);
    if (answer) {
      socket.send(JSON.stringify({ id: message.id, ...answer }));
    }
  });
  await new Promise((resolve) => {
    socket.addEventListener("open", resolve);
  });
  return { socket, messages };
};
/** Seconds left that go down by this much with each question. */
const counting = (from: number, step: number) => {
  let seconds = from + step;
  return () => {
    seconds -= step;
    return { seconds };
  };
};

const get = (token: string) =>
  fetch(`http://localhost:${server.port}/live`, { headers: { Authorization: `Bearer ${token}` } });

test("needs a session and a WebSocket", async () => {
  expect((await get("wrong")).status).toBe(401);
  expect((await get("token")).status).toBe(426);
});

test("time that runs down means a break", async () => {
  await open(counting(300, 1));
  expect(await live.findOnBreak([userId])).toEqual(new Set([userId]));
});

test("time that stands still, none at all, silence or no phone does not", async () => {
  expect(await live.findOnBreak([userId])).toEqual(new Set());
  for (const reply of [counting(300, 0), counting(0, 0), () => undefined]) {
    const { socket } = await open(reply);
    expect(await live.findOnBreak([userId])).toEqual(new Set());
    socket.close();
    await Bun.sleep(10);
  }
});

test("a dead connection does not hide the phone's new one", async () => {
  await open(() => undefined);
  await open(counting(300, 1));
  expect(await live.findOnBreak([userId])).toEqual(new Set([userId]));
});

test("a message that makes no sense is ignored", async () => {
  const { socket } = await open(counting(300, 1));
  socket.send("not json");
  socket.send(JSON.stringify({ id: 1, seconds: "many" }));
  socket.send(new Uint8Array(10));
  expect(await live.findOnBreak([userId])).toEqual(new Set([userId]));
});

test("a challenge has arrived once the phone says so", async () => {
  const { messages, socket } = await open(({ type }) => (type === "challenge" ? { ok: true } : undefined));
  expect(await live.challenge(userId, CHALLENGE)).toBe(true);
  expect(messages).toMatchObject([{ type: "challenge", challenge: CHALLENGE }]);
  socket.close();
  await Bun.sleep(10);
  expect(await live.challenge(userId, CHALLENGE)).toBe(false);
});

test("a phone that refuses or stays silent did not get it", async () => {
  const { socket } = await open(() => ({ ok: false }));
  expect(await live.challenge(userId, CHALLENGE)).toBe(false);
  socket.close();
  await open(() => undefined);
  expect(await live.challenge(userId, CHALLENGE)).toBe(false);
});

test("the last seconds end on the server's clock", async () => {
  const { messages } = await open(() => undefined);
  live.endSoon(userId);
  await Bun.sleep(5);
  expect(messages).toEqual([]);
  await Bun.sleep(40);
  expect(messages).toMatchObject([{ type: "end" }]);
});

test("news about the agent reaches a phone that is connected", async () => {
  expect(live.isConnected(userId)).toBe(false);
  const { messages } = await open(() => undefined);
  expect(live.isConnected(userId)).toBe(true);
  const run = { id: "1", seconds: 840, endedAt: NOW.toISOString() };
  live.agentFinished(userId, run);
  live.agentStarted(userId);
  live.agentStarted("someone else");
  await Bun.sleep(20);
  expect(messages).toHaveLength(2);
  expect(messages).toMatchObject([{ type: "agentFinished", run }, { type: "agentStarted" }]);
});
