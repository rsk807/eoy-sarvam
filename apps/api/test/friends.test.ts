import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { testClient } from "hono/testing";

import type { AppType } from "../src/app";
import { createApp } from "../src/app";
import { createBookshelf } from "../src/bookshelf";
import { friends, ledger, sessions, users } from "../src/db/schema";
import { CHALLENGES_DAILY, DAILY_LIMITS } from "../src/economy";
import { hashToken } from "../src/tokens";
import { createBookSource } from "./book-source";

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

const api = () => testClient(app).friends;
const signIn = async (username: string) => {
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
  return { id: user.id, username, headers: { Authorization: `Bearer ${username}` } };
};
type Phone = Awaited<ReturnType<typeof signIn>>;

const earn = (phone: Phone, ...days: Array<string>) =>
  db.insert(ledger).values(
    days.map((day) => ({
      userId: phone.id,
      currency: "mind" as const,
      amount: 1,
      reason: "read" as const,
      key: crypto.randomUUID(),
      day,
    })),
  );

const list = async (phone: Phone) => {
  const response = await api().$get({}, phone);
  if (response.status !== 200) {
    throw new Error(`no list: ${response.status}`);
  }
  return response.json();
};
const ask = (phone: Phone, username: string) => api().$post({ json: { username } }, phone);
const accept = (phone: Phone, username: string) =>
  api()[":username"].accept.$post({ param: { username } }, phone);
const remove = (phone: Phone, username: string) => api()[":username"].$delete({ param: { username } }, phone);
const befriend = async (one: Phone, other: Phone) => {
  await ask(one, other.username);
  expect((await accept(other, one.username)).status).toBe(200);
};

const NOBODY = { sharing: false, friends: [], requests: [], asked: [] };
const NEW = { muted: false, challengesLeft: CHALLENGES_DAILY, sent: null };

test("needs a session", async () => {
  expect((await app.request("/friends")).status).toBe(401);
  expect((await app.request("/friends/priya_ai", { method: "DELETE" })).status).toBe(401);
});

describe("asking", () => {
  test("neither side sees a streak until the other accepts", async () => {
    const [arjun, priya] = [await signIn("arjun_r"), await signIn("priya_ai")];
    await earn(priya, "2026-12-26", "2026-12-25");
    const response = await ask(arjun, "priya_ai");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ friends: false });
    // Exact, so nothing else about a person can slip out.
    expect(await list(arjun)).toEqual({ ...NOBODY, asked: ["priya_ai"] });
    expect(await list(priya)).toEqual({ ...NOBODY, requests: ["arjun_r"] });

    expect((await accept(priya, "arjun_r")).status).toBe(200);
    expect(await list(arjun)).toEqual({ ...NOBODY, friends: [{ username: "priya_ai", streak: 2, ...NEW }] });
    expect(await list(priya)).toEqual({ ...NOBODY, friends: [{ username: "arjun_r", streak: 0, ...NEW }] });
  });

  test("the username can be typed with capitals and spaces around it", async () => {
    const [arjun] = [await signIn("arjun_r"), await signIn("priya_ai")];
    expect((await ask(arjun, " Priya_AI ")).status).toBe(200);
    expect((await list(arjun)).asked).toEqual(["priya_ai"]);
  });

  test("asking someone who already asked you makes you friends", async () => {
    const [arjun, priya] = [await signIn("arjun_r"), await signIn("priya_ai")];
    await ask(arjun, "priya_ai");
    const response = await ask(priya, "arjun_r");
    expect(await response.json()).toEqual({ friends: true });
    expect((await list(arjun)).friends).toHaveLength(1);
    expect(await list(priya)).toMatchObject({ requests: [], asked: [] });
  });

  test("asking at the same moment leaves one friendship and no requests", async () => {
    const [arjun, priya] = [await signIn("arjun_r"), await signIn("priya_ai")];
    await Promise.all([ask(arjun, "priya_ai"), ask(priya, "arjun_r")]);
    expect(await list(arjun)).toEqual({ ...NOBODY, friends: [{ username: "priya_ai", streak: 0, ...NEW }] });
    expect(await db.select().from(friends)).toHaveLength(2);
  });

  test("asking twice changes nothing, and neither does asking a friend", async () => {
    const [arjun, priya] = [await signIn("arjun_r"), await signIn("priya_ai")];
    await ask(arjun, "priya_ai");
    await ask(arjun, "priya_ai");
    expect((await list(priya)).requests).toEqual(["arjun_r"]);
    await accept(priya, "arjun_r");
    expect(await (await ask(arjun, "priya_ai")).json()).toEqual({ friends: true });
    expect((await list(priya)).requests).toEqual([]);
  });

  test("nobody by that name, and yourself", async () => {
    const arjun = await signIn("arjun_r");
    expect((await ask(arjun, "nobody_here")).status).toBe(404);
    const self = await ask(arjun, "arjun_r");
    expect(self.status).toBe(422);
    expect(await list(arjun)).toEqual(NOBODY);
    const { status } = await app.request("/friends", {
      method: "POST",
      headers: { ...arjun.headers, "Content-Type": "application/json" },
      body: JSON.stringify({ username: "no spaces!" }),
    });
    expect(status).toBe(400);
  });

  test("there is a limit for each day, and a wrong name counts too", async () => {
    const [arjun] = [await signIn("arjun_r"), await signIn("priya_ai")];
    for (let asked = 0; asked < DAILY_LIMITS.friend; asked += 1) {
      expect((await ask(arjun, `nobody_${asked}`)).status).toBe(404);
    }
    expect((await ask(arjun, "priya_ai")).status).toBe(429);
    now = new Date("2026-12-26T18:31:00Z");
    expect((await ask(arjun, "priya_ai")).status).toBe(200);
  });
});

describe("accepting", () => {
  test("only works for a request that was made", async () => {
    const [arjun, priya] = [await signIn("arjun_r"), await signIn("priya_ai")];
    expect((await accept(arjun, "priya_ai")).status).toBe(404);
    await ask(arjun, "priya_ai");
    // The one who asked cannot say yes for the other.
    expect((await accept(arjun, "priya_ai")).status).toBe(404);
    expect((await list(priya)).friends).toEqual([]);
  });

  test("a second tap is fine", async () => {
    const [arjun, priya] = [await signIn("arjun_r"), await signIn("priya_ai")];
    await befriend(arjun, priya);
    expect((await accept(priya, "arjun_r")).status).toBe(200);
    expect((await list(priya)).friends).toHaveLength(1);
  });
});

describe("removing", () => {
  test("ends it for both", async () => {
    const [arjun, priya] = [await signIn("arjun_r"), await signIn("priya_ai")];
    await befriend(arjun, priya);
    expect((await remove(priya, "arjun_r")).status).toBe(200);
    expect(await list(arjun)).toEqual(NOBODY);
    expect(await list(priya)).toEqual(NOBODY);
    expect((await remove(priya, "arjun_r")).status).toBe(200);
  });

  test("declines a request, and takes one back", async () => {
    const [arjun, priya] = [await signIn("arjun_r"), await signIn("priya_ai")];
    await ask(arjun, "priya_ai");
    await remove(priya, "arjun_r");
    expect(await list(arjun)).toEqual(NOBODY);
    await ask(arjun, "priya_ai");
    await remove(arjun, "priya_ai");
    expect(await list(priya)).toEqual(NOBODY);
  });

  test("leaves everyone else alone", async () => {
    const [arjun, priya, kabir] = [await signIn("arjun_r"), await signIn("priya_ai"), await signIn("kabir")];
    await befriend(arjun, priya);
    await befriend(arjun, kabir);
    await befriend(priya, kabir);
    await remove(arjun, "priya_ai");
    expect((await list(arjun)).friends.map(({ username }) => username)).toEqual(["kabir"]);
    expect((await list(priya)).friends.map(({ username }) => username)).toEqual(["kabir"]);
    expect((await list(kabir)).friends).toHaveLength(2);
  });
});

test("the longest streak comes first, and then the username", async () => {
  const arjun = await signIn("arjun_r");
  for (const username of ["zoya", "bela", "priya_ai"]) {
    const other = await signIn(username);
    await befriend(arjun, other);
    if (username === "priya_ai") {
      await earn(other, "2026-12-25", "2026-12-24", "2026-12-22");
    }
  }
  expect((await list(arjun)).friends).toEqual([
    { username: "priya_ai", streak: 2, ...NEW },
    { username: "bela", streak: 0, ...NEW },
    { username: "zoya", streak: 0, ...NEW },
  ]);
});
