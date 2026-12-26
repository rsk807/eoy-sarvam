import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeAll, beforeEach, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import { dailyUsage, sessions, users } from "../src/db/schema";
import { DAILY_LIMITS } from "../src/economy";
import { createListener } from "../src/listen";
import { websocket } from "../src/socket";
import { hashToken } from "../src/tokens";
import type { Listen } from "../src/voice";

const NOW = new Date("2026-12-25T06:00:00Z");
const db = drizzle(new PGlite());
let userId: string;
let sarvam: {
  bytes: number;
  stopped: boolean;
  closed: boolean;
  say: (text: string) => void;
  end: (problem?: Error) => void;
};
let ready: Promise<unknown>;
let server: ReturnType<typeof start>;

const listen: Listen = async (_rate, onText, onEnd) => {
  await ready;
  sarvam = { bytes: 0, stopped: false, closed: false, say: onText, end: onEnd };
  return {
    send: (pcm) => {
      sarvam.bytes += pcm.byteLength;
      onText(`${sarvam.bytes} bytes`);
    },
    stop: () => {
      sarvam.stopped = true;
      onText("the last words");
      onEnd();
    },
    close: () => {
      sarvam.closed = true;
    },
  };
};

const start = (longestMs?: number) => {
  const listener = createListener(db, listen, () => NOW, longestMs);
  return Bun.serve({
    port: 0,
    fetch: (request, connection) => listener.connect(request, connection),
    websocket,
  });
};

beforeAll(async () => {
  await migrate(db, { migrationsFolder: `${import.meta.dir}/../drizzle` });
});
beforeEach(async () => {
  await db.execute(sql`truncate ${users} cascade`);
  const [user] = await db.insert(users).values({ username: "sarvam_dev" }).returning({ id: users.id });
  userId = user?.id ?? "";
  await db.insert(sessions).values({
    userId,
    tokenHash: hashToken("token"),
    lastUsedAt: NOW,
    expiresAt: new Date("2028-01-01"),
  });
  ready = Promise.resolve();
  server = start();
});
afterEach(() => server.stop(true));

const open = async () => {
  const messages: Array<unknown> = [];
  const socket = new WebSocket(`ws://localhost:${server.port}/listen?rate=16000`, {
    headers: { Authorization: "Bearer token" },
  });
  const closed = new Promise<number>((resolve) => {
    socket.addEventListener("close", ({ code }) => resolve(code));
  });
  socket.addEventListener("message", ({ data }) => messages.push(JSON.parse(String(data))));
  await new Promise((resolve) => {
    socket.addEventListener("open", resolve);
  });
  return { socket, messages, closed };
};
const until = async (check: () => boolean) => {
  for (let tries = 0; tries < 200 && !check(); tries += 1) {
    await Bun.sleep(5);
  }
  expect(check()).toBe(true);
};

const get = (rate: string, token: string) =>
  fetch(`http://localhost:${server.port}/listen?rate=${rate}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

test("a session and a sensible sample rate are needed", async () => {
  expect((await get("16000", "wrong")).status).toBe(401);
  expect((await get("48000", "token")).status).toBe(400);
  expect((await get("16000", "token")).status).toBe(426);
});

test("words come back while talking, and stop brings the last ones", async () => {
  const { socket, messages, closed } = await open();
  socket.send(new Uint8Array(3200));
  await until(() => messages.length === 1);
  socket.send("stop");
  expect(await closed).toBe(1000);
  expect(messages).toEqual([{ text: "3200 bytes" }, { text: "the last words" }]);
});

test("audio sent before Sarvam is ready is kept", async () => {
  const sarvamReady = Promise.withResolvers();
  ready = sarvamReady.promise;
  const { socket, messages, closed } = await open();
  socket.send(new Uint8Array(3200));
  socket.send(new Uint8Array(3200));
  socket.send("stop");
  await Bun.sleep(30);
  sarvamReady.resolve(undefined);
  expect(await closed).toBe(1000);
  expect(messages).toEqual([{ text: "3200 bytes" }, { text: "6400 bytes" }, { text: "the last words" }]);
});

test("a recording that runs too long is stopped", async () => {
  await server.stop(true);
  server = start(50);
  const { closed, messages } = await open();
  expect(await closed).toBe(1000);
  expect(messages).toEqual([{ text: "the last words" }]);
});

test("a phone that leaves closes Sarvam's side too", async () => {
  const { socket, messages } = await open();
  socket.send(new Uint8Array(3200));
  await until(() => messages.length === 1);
  socket.close();
  await until(() => sarvam.closed);
});

test("a problem at Sarvam is told apart from a normal end", async () => {
  const { socket, messages, closed } = await open();
  socket.send(new Uint8Array(3200));
  await until(() => messages.length === 1);
  sarvam.end(new Error("down"));
  expect(await closed).toBe(1011);
  expect(messages.at(-1)).toEqual({ error: "ai_unavailable" });
});

test("recordings stop at the daily limit", async () => {
  await db
    .insert(dailyUsage)
    .values({ userId, day: "2026-12-25", kind: "speech", used: DAILY_LIMITS.speech });
  const { messages, closed } = await open();
  expect(await closed).toBe(1011);
  expect(messages).toEqual([{ error: "daily_limit" }]);
});
