import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { testClient } from "hono/testing";

import { APP_ORIGINS } from "../src/android-apps";
import type { AppType } from "../src/app";
import { createApp } from "../src/app";
import { SESSION_MS } from "../src/auth";
import { challenges, chapterAudio, quizzes, users } from "../src/db/schema";
import { AGENT_TIMEOUT_MS, streakOf } from "../src/economy";
import { audioParts, findChapter } from "../src/reading";
import { pickFair } from "../src/sarvam";
import type { Ai } from "../src/sarvam";
import { createPasskey } from "./authenticator";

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

const db = drizzle(new PGlite());
beforeAll(async () => {
  await migrate(db, { migrationsFolder: `${import.meta.dir}/../drizzle` });
});

beforeEach(async () => {
  await db.execute(sql`truncate ${users}, ${challenges}, ${chapterAudio}, ${quizzes} cascade`);
  now = new Date("2026-12-25T06:00:00Z");
  spoken = [];
  quizzesWritten = 0;
  app = createApp(db, { passkeyDomain: "localhost", ai, clock: () => now });
});

type Passkey = ReturnType<typeof createPasskey>;
const startSignUp = async (username: string) => {
  const response = await api()["sign-up"].start.$post({ json: { username } });
  if (response.status !== 200) {
    throw new Error(`sign-up did not start: ${response.status}`);
  }
  return response.json();
};
const finishSignUp = (challengeId: string, response: ReturnType<Passkey["create"]>) =>
  api()["sign-up"].finish.$post({ json: { challengeId, response } });
const signUp = async (username = "arjun_dev", passkey = createPasskey()) => {
  const { challengeId, options } = await startSignUp(username);
  const response = await finishSignUp(challengeId, passkey.create(options));
  if (response.status !== 201) {
    throw new Error(`sign-up failed: ${response.status}`);
  }
  return bearer((await response.json()).token);
};
const startSignIn = async () => {
  const response = await api()["sign-in"].start.$post();
  if (response.status !== 200) {
    throw new Error(`sign-in did not start: ${response.status}`);
  }
  return response.json();
};
const finishSignIn = (challengeId: string, response: ReturnType<Passkey["get"]>) =>
  api()["sign-in"].finish.$post({ json: { challengeId, response } });
const signIn = async (passkey: Passkey) => {
  const { challengeId, options } = await startSignIn();
  return finishSignIn(challengeId, passkey.get(options));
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

describe("sign-up", () => {
  test("creates the account and signs in", async () => {
    const { options } = await startSignUp("arjun_dev");
    expect(options.rp.id).toBe("localhost");
    expect(options.authenticatorSelection).toMatchObject({
      residentKey: "required",
      userVerification: "required",
    });
    expect((await me(await signUp("Arjun_Dev"))).username).toBe("arjun_dev");
  });

  test("a username can only be used once, whatever its case", async () => {
    await signUp("arjun_dev");
    const again = await api()["sign-up"].start.$post({ json: { username: "Arjun_Dev" } });
    expect(again.status).toBe(409);
  });

  test("two people finishing with the same username get one account", async () => {
    const [first, second] = [await startSignUp("arjun_dev"), await startSignUp("arjun_dev")];
    const loser = createPasskey();
    expect((await finishSignUp(first.challengeId, createPasskey().create(first.options))).status).toBe(201);
    expect((await finishSignUp(second.challengeId, loser.create(second.options))).status).toBe(409);
    expect((await signIn(loser)).status).toBe(401);
  });

  test("bad usernames and unknown tokens are refused", async () => {
    expect((await api()["sign-up"].start.$post({ json: { username: "a b" } })).status).toBe(400);
    expect((await api().me.$get({}, bearer("nope"))).status).toBe(401);
    expect((await app.request("/me")).status).toBe(401);
  });

  test("another app, another domain or a phone without a screen lock is refused", async () => {
    for (const device of [
      { origin: "android:apk-key-hash:c29tZW9uZS1lbHNl" },
      { domain: "example.com" },
      { screenLock: false },
    ]) {
      const { challengeId, options } = await startSignUp("arjun_dev");
      const response = await finishSignUp(challengeId, createPasskey(device).create(options));
      expect(response.status).toBe(401);
    }
  });

  test("a challenge works once, even when the first try is refused", async () => {
    const { challengeId, options } = await startSignUp("arjun_dev");
    const refused = createPasskey({ domain: "example.com" }).create(options);
    expect((await finishSignUp(challengeId, refused)).status).toBe(401);
    expect((await finishSignUp(challengeId, createPasskey().create(options))).status).toBe(401);
  });

  test("a challenge runs out after five minutes", async () => {
    const { challengeId, options } = await startSignUp("arjun_dev");
    advance(5 * MINUTE);
    expect((await finishSignUp(challengeId, createPasskey().create(options))).status).toBe(401);
  });
});

describe("sign-in", () => {
  test("a passkey returns to its own account", async () => {
    const passkey = createPasskey();
    await drink(await signUp("arjun_dev", passkey), 2);
    await signUp("stranger");
    const response = await signIn(passkey);
    if (response.status !== 200) {
      throw new Error(`sign-in failed: ${response.status}`);
    }
    const { username, balances } = await me(bearer((await response.json()).token));
    expect(username).toBe("arjun_dev");
    expect(balances.health).toBe(2);
  });

  test("an unknown passkey is refused", async () => {
    await signUp();
    expect((await signIn(createPasskey())).status).toBe(401);
  });

  test("a known passkey ID signed with another key is refused", async () => {
    const passkey = createPasskey();
    await signUp("arjun_dev", passkey);
    const { challengeId, options } = await startSignIn();
    const { id, rawId } = passkey.get(options);
    const response = await finishSignIn(challengeId, { ...createPasskey().get(options), id, rawId });
    expect(response.status).toBe(401);
  });

  test("a captured response cannot be sent again", async () => {
    const passkey = createPasskey();
    await signUp("arjun_dev", passkey);
    const { challengeId, options } = await startSignIn();
    const captured = passkey.get(options);
    expect((await finishSignIn(challengeId, captured)).status).toBe(200);
    expect((await finishSignIn(challengeId, captured)).status).toBe(401);
    expect((await finishSignIn((await startSignIn()).challengeId, captured)).status).toBe(401);
  });

  test("a sign-up challenge cannot be used to sign in", async () => {
    const passkey = createPasskey();
    await signUp("arjun_dev", passkey);
    const { challengeId, options } = await startSignUp("stranger");
    expect((await finishSignIn(challengeId, passkey.get(options))).status).toBe(401);
  });

  test("a copied passkey, whose count went back, is refused", async () => {
    const passkey = createPasskey({ keepsCount: true });
    await signUp("arjun_dev", passkey);
    expect((await signIn(passkey)).status).toBe(200);
    expect((await signIn(passkey)).status).toBe(200);
    passkey.resetCount();
    expect((await signIn(passkey)).status).toBe(401);
  });
});

describe("sessions", () => {
  test("signing out ends only this phone's session", async () => {
    const passkey = createPasskey();
    const first = await signUp("arjun_dev", passkey);
    const response = await signIn(passkey);
    if (response.status !== 200) {
      throw new Error(`sign-in failed: ${response.status}`);
    }
    const second = bearer((await response.json()).token);
    await api()["sign-out"].$post({}, first);
    expect((await api().me.$get({}, first)).status).toBe(401);
    expect((await api().me.$get({}, second)).status).toBe(200);
  });

  test("a session ends when unused, and using it keeps it going", async () => {
    const phone = await signUp();
    advance(SESSION_MS - MINUTE);
    expect((await api().me.$get({}, phone)).status).toBe(200);
    advance(SESSION_MS - MINUTE);
    expect((await api().me.$get({}, phone)).status).toBe(200);
    advance(SESSION_MS);
    expect((await api().me.$get({}, phone)).status).toBe(401);
  });
});

const claim = (address: string) =>
  app.request("/laptops", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Real-IP": address },
    body: JSON.stringify({ code: "000000", name: "MacBook" }),
  });

describe("limits", () => {
  test("guessing pairing codes is stopped, for that address and that minute", async () => {
    for (let guess = 0; guess < 10; guess += 1) {
      expect((await claim("10.0.0.1")).status).not.toBe(429);
    }
    expect((await claim("10.0.0.1")).status).toBe(429);
    expect((await claim("10.0.0.2")).status).not.toBe(429);
    advance(MINUTE);
    expect((await claim("10.0.0.1")).status).not.toBe(429);
  });

  test("an oversized request is refused", async () => {
    const body = JSON.stringify({ username: "a".repeat(70_000) });
    const headers = { "Content-Type": "application/json", "Content-Length": String(body.length) };
    expect((await app.request("/sign-up/start", { method: "POST", headers, body })).status).toBe(413);
  });
});

test("Android can check which apps may use our passkeys", async () => {
  const links = await (await api()[".well-known"]["assetlinks.json"].$get()).json();
  expect(links.map(({ target }) => target.package_name)).toEqual([
    "com.playcosi.stopprocrastinating",
    "com.playcosi.stopprocrastinating.dev",
  ]);
  for (const { target } of links) {
    expect(target.sha256_cert_fingerprints[0]).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  }
  expect(APP_ORIGINS[0]).toMatch(/^android:apk-key-hash:[\w-]{43}$/);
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
  test("the npx package carries the code and our address, and only accepts a real code", async () => {
    const response = await app.request("http://192.168.1.10:3000/h/482910");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const files = await new Bun.Archive(await response.bytes()).files();
    expect(await files.get("package/run.js")?.text()).toContain(
      '"pair", "482910", "--api", "http://192.168.1.10:3000"',
    );
    expect(await files.get("package/cli.js")?.text()).toContain("stop-procrastinating-hook");
    expect((await app.request("/h/48291x")).status).toBe(400);
  });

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
