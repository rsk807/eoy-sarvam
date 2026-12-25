import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { testClient } from "hono/testing";

import type { AppType } from "../src/app";
import { createApp } from "../src/app";
import { AGENT_TIMEOUT_MS, streakOf } from "../src/economy";
import { audioParts, findChapter } from "../src/reading";
import { pickFair } from "../src/sarvam";
import type { Ai } from "../src/sarvam";

const MINUTE = 60_000;
const newKey = () => crypto.randomUUID();
const bearer = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

let app: AppType;
let now: Date;
let spoken: Array<string>;
let quizzesWritten: number;
const ai: Ai = {
  speak: async (text) => {
    spoken.push(text);
    return Buffer.from("mp3");
  },
  writeQuiz: async () => {
    quizzesWritten += 1;
    return [0, 1, 2, 3].map((answer) => ({
      question: `Question ${answer}`,
      options: ["a", "b", "c", "d"],
      answer,
      why: "It says so.",
    }));
  },
};
const advance = (ms: number) => {
  now = new Date(now.getTime() + ms);
};
const api = () => testClient(app);

beforeEach(async () => {
  const db = drizzle(new PGlite());
  await migrate(db, { migrationsFolder: `${import.meta.dir}/../drizzle` });
  now = new Date("2026-12-25T06:00:00Z");
  spoken = [];
  quizzesWritten = 0;
  app = createApp(db, { ai, clock: () => now });
});

const signUp = async (username = "arjun_dev") => {
  const response = await api().accounts.$post({ json: { username } });
  if (response.status !== 201) {
    throw new Error(`sign-up failed: ${response.status}`);
  }
  return bearer((await response.json()).token);
};
const me = async (phone: ReturnType<typeof bearer>) => {
  const response = await api().me.$get({}, phone);
  if (!response.ok) {
    throw new Error(`/me failed: ${response.status}`);
  }
  return response.json();
};
const drink = async (phone: ReturnType<typeof bearer>, glasses: number) => {
  for (let glass = 0; glass < glasses; glass += 1) {
    await api().water.$post({ json: { key: newKey() } }, phone);
  }
};
const createCode = async (phone: ReturnType<typeof bearer>) => {
  const response = await api()["pairing-codes"].$post({}, phone);
  if (response.status !== 201) {
    throw new Error(`no pairing code: ${response.status}`);
  }
  return (await response.json()).code;
};
const pair = async (phone: ReturnType<typeof bearer>) => {
  const code = await createCode(phone);
  const claimed = await api().laptops.$post({ json: { code, name: "MacBook" } });
  if (claimed.status !== 201) {
    throw new Error(`pairing failed: ${claimed.status}`);
  }
  return { code, laptop: bearer((await claimed.json()).token) };
};
const report = (laptop: ReturnType<typeof bearer>, status: "working" | "idle") =>
  api().agent.status.$post({ json: { status } }, laptop);
const buy = (phone: ReturnType<typeof bearer>, expectedCost: number, key = newKey(), minutes: 5 | 10 = 5) =>
  api().unlocks.$post({ json: { key, currency: "health", minutes, expectedCost } }, phone);

test("health check", async () => {
  expect((await api().health.$get()).status).toBe(200);
});

describe("accounts", () => {
  test("a username can only be used once, whatever its case", async () => {
    await signUp("arjun_dev");
    const again = await api().accounts.$post({ json: { username: "Arjun_Dev" } });
    expect(again.status).toBe(409);
  });

  test("bad usernames and unknown tokens are refused", async () => {
    expect((await api().accounts.$post({ json: { username: "a b" } })).status).toBe(400);
    expect((await api().me.$get({}, bearer("nope"))).status).toBe(401);
    expect((await app.request("/me")).status).toBe(401);
  });
});

describe("water", () => {
  test("counts every glass but only pays for the first six", async () => {
    const phone = await signUp();
    await drink(phone, 8);
    const { water, balances } = await me(phone);
    expect(water).toEqual({ glasses: 8, cap: 6 });
    expect(balances.health).toBe(6);
  });

  test("a retried request counts once", async () => {
    const phone = await signUp();
    const key = newKey();
    await api().water.$post({ json: { key } }, phone);
    await api().water.$post({ json: { key } }, phone);
    expect((await me(phone)).water.glasses).toBe(1);
  });

  test("the limit resets at midnight in India", async () => {
    const phone = await signUp();
    now = new Date("2026-12-25T18:29:00Z"); // 23:59 IST
    await drink(phone, 6);
    advance(2 * MINUTE);
    await drink(phone, 1);
    const { water, balances, streak } = await me(phone);
    expect(water.glasses).toBe(1);
    expect(balances.health).toBe(7);
    expect(streak).toBe(2);
  });
});

describe("unlocks", () => {
  test("spends coins, and refuses when there are too few", async () => {
    const phone = await signUp();
    await drink(phone, 4);
    expect(await (await buy(phone, 3)).json()).toEqual({ minutes: 5, currency: "health", cost: 3 });
    expect((await me(phone)).balances.health).toBe(1);
    const refused = await buy(phone, 3);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: "not_enough_coins" });
  });

  test("a double tap pays once", async () => {
    const phone = await signUp();
    await drink(phone, 6);
    const key = newKey();
    const taps = await Promise.all([buy(phone, 3, key), buy(phone, 3, key)]);
    expect(taps.map((tap) => tap.status)).toEqual([200, 200]);
    expect((await me(phone)).balances.health).toBe(3);
    const found = await api().unlocks[":key"].$get({ param: { key } }, phone);
    expect(found.status).toBe(200);
  });

  test("two purchases cannot spend the same coins", async () => {
    const phone = await signUp();
    await drink(phone, 3);
    const both = await Promise.all([buy(phone, 3), buy(phone, 3)]);
    expect(both.map((response) => response.status).toSorted((a, b) => a - b)).toEqual([200, 409]);
    expect((await me(phone)).balances.health).toBe(0);
  });

  test("ten minutes costs twice as much as five", async () => {
    const phone = await signUp();
    await drink(phone, 6);
    expect((await buy(phone, 6, newKey(), 10)).status).toBe(200);
  });

  test("the emergency pass works once a day", async () => {
    const phone = await signUp();
    expect(await (await api()["emergency-pass"].$post({}, phone)).json()).toEqual({ minutes: 2 });
    expect((await api()["emergency-pass"].$post({}, phone)).status).toBe(409);
    expect((await me(phone)).emergencyPass).toBe(false);
    advance(24 * 60 * MINUTE);
    expect((await me(phone)).emergencyPass).toBe(true);
  });
});

describe("laptop and agent", () => {
  test("a pairing code works once and expires", async () => {
    const phone = await signUp();
    const { code } = await pair(phone);
    expect((await api().laptops.$post({ json: { code, name: "Other" } })).status).toBe(404);
    const late = await createCode(phone);
    advance(10 * MINUTE);
    expect((await api().laptops.$post({ json: { code: late, name: "Late" } })).status).toBe(404);
  });

  test("prices double while the agent works", async () => {
    const phone = await signUp();
    const { laptop } = await pair(phone);
    await drink(phone, 6);
    await report(laptop, "working");
    expect((await me(phone)).priceMultiplier).toBe(2);
    const oldPrice = await buy(phone, 3);
    expect(await oldPrice.json()).toEqual({ error: "price_changed" });
    expect((await buy(phone, 6)).status).toBe(200);
    await report(laptop, "idle");
    expect((await me(phone)).priceMultiplier).toBe(1);
  });

  test("a silent laptop counts as idle, and its session ends when it was last heard from", async () => {
    const phone = await signUp();
    const { laptop } = await pair(phone);
    await report(laptop, "working");
    advance(10 * MINUTE);
    await report(laptop, "working");
    advance(AGENT_TIMEOUT_MS);
    const { agent, recap } = await me(phone);
    expect(agent.working).toBe(false);
    expect(recap?.seconds).toBe(600);
  });

  test("the recap adds up what was earned while the agent worked", async () => {
    const phone = await signUp();
    const { laptop } = await pair(phone);
    await drink(phone, 1);
    advance(MINUTE);
    await report(laptop, "working");
    advance(MINUTE);
    await drink(phone, 2);
    advance(MINUTE);
    await report(laptop, "idle");
    expect((await me(phone)).recap).toMatchObject({ laptop: "MacBook", seconds: 120, earned: 2 });
  });

  test("status refuses anything beyond working or idle", async () => {
    const { laptop } = await pair(await signUp());
    const leaky = await app.request("/agent/status", {
      method: "POST",
      headers: { ...laptop.headers, "Content-Type": "application/json" },
      body: JSON.stringify({ status: "working", prompt: "secret" }),
    });
    expect(leaky.status).toBe(400);
  });

  test("an unpaired laptop can no longer report, and one user cannot unpair another's", async () => {
    const phone = await signUp();
    const stranger = await signUp("stranger");
    const { laptop } = await pair(phone);
    const id = (await me(phone)).laptops[0]?.id ?? "";
    await api().laptops[":id"].$delete({ param: { id } }, stranger);
    expect((await report(laptop, "working")).status).toBe(200);
    await api().laptops[":id"].$delete({ param: { id } }, phone);
    expect((await report(laptop, "working")).status).toBe(401);
  });
});

describe("reading", () => {
  const param = { id: "pride-1" };

  test("a chapter pays once a day, and only after enough time to read it", async () => {
    const phone = await signUp();
    expect((await api().chapters[":id"].finish.$post({ param }, phone)).status).toBe(409);
    await api().chapters[":id"].$get({ param }, phone);
    advance(20_000);
    expect((await api().chapters[":id"].finish.$post({ param }, phone)).status).toBe(409);
    advance(2 * MINUTE);
    const first = await api().chapters[":id"].finish.$post({ param }, phone);
    expect(await first.json()).toEqual({ earned: 2 });
    const second = await api().chapters[":id"].finish.$post({ param }, phone);
    expect(await second.json()).toEqual({ earned: 0 });
    expect((await me(phone)).balances.mind).toBe(2);
    const shelf = await (await api().chapters.$get({}, phone)).json();
    expect(shelf).toContainEqual(
      expect.objectContaining({ id: "pride-1", readToday: true, quizToday: false }),
    );
  });

  test("audio is made once, even when two people ask together", async () => {
    const phone = await signUp();
    const listen = () =>
      api().chapters[":id"].audio[":part"].$get({ param: { id: "pride-1", part: "0" } }, phone);
    const both = await Promise.all([listen(), listen()]);
    expect(both.map((response) => response.status)).toEqual([200, 200]);
    expect(await (await listen()).text()).toBe("mp3");
    expect(spoken).toHaveLength(1);
    const missing = { param: { id: "pride-1", part: "99" } };
    expect((await api().chapters[":id"].audio[":part"].$get(missing, phone)).status).toBe(503);
  });

  test("audio parts fit Bulbul's limit and lose no text", () => {
    for (const id of ["pride-1", "oz-1", "alice-1", "time-1", "meditations-2"]) {
      const chapter = findChapter(id);
      const parts = chapter ? audioParts(chapter) : [];
      expect(Math.max(...parts.map((part) => part.length))).toBeLessThanOrEqual(2500);
      expect(parts.join("\n")).toBe(chapter?.paragraphs.join("\n") ?? "");
    }
  });

  test("only questions with one defensible answer are kept", () => {
    const question = {
      question: "Who?",
      options: ["Long", "Bingley", "Morris", "Lucas"],
      answer: 1,
      why: "Text.",
    };
    const fair = { correct: ["bingley"] };
    const six = Array.from({ length: 6 }, () => question);
    const kept = pickFair(six, [fair, { correct: ["Bingley", "Long"] }, { correct: [] }, fair, fair, fair]);
    expect(kept).toHaveLength(4);
    expect(pickFair(six, [fair, fair, fair, { correct: ["Morris"] }])).toBeUndefined();
  });

  test("a quiz hides its answers, and pays once a day from three right answers", async () => {
    const phone = await signUp();
    const quiz = await api().chapters[":id"].quiz.$get({ param }, phone);
    expect(await quiz.text()).not.toContain("answer");
    const hand = async (answers: Array<number>) =>
      (await api().chapters[":id"].quiz.$post({ param, json: { answers } }, phone)).json();
    expect(await hand([0, 1, 0, 0])).toMatchObject({ correct: 2, passed: false, earned: 0 });
    expect(await hand([0, 1, 2, 0])).toMatchObject({ correct: 3, passed: true, earned: 2 });
    expect(await hand([0, 1, 2, 3])).toMatchObject({ correct: 4, passed: true, earned: 0 });
    await api().chapters[":id"].quiz.$get({ param }, phone);
    expect(quizzesWritten).toBe(1);
  });
});

test("a streak survives until the day is over, and a gap ends it", () => {
  const today = new Date("2026-12-25T06:00:00Z");
  expect(streakOf(["2026-12-24", "2026-12-23"], today)).toBe(2);
  expect(streakOf(["2026-12-25", "2026-12-23"], today)).toBe(1);
  expect(streakOf(["2026-12-23"], today)).toBe(0);
});
