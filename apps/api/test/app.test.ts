import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { testClient } from "hono/testing";

import { APP_ORIGINS } from "../src/android-apps";
import type { AppType } from "../src/app";
import { createApp } from "../src/app";
import { SESSION_MS } from "../src/auth";
import { createBookshelf } from "../src/bookshelf";
import {
  books,
  challenges,
  chapterAudio,
  chapterTranslations,
  ledger,
  quizTranslations,
  quizzes,
  users,
} from "../src/db/schema";
import {
  AGENT_TIMEOUT_MS,
  CURRENCIES,
  DAILY_LIMITS,
  RANKS_SHOWN,
  WATER_WAIT_SECONDS,
  dayOf,
  streakOf,
} from "../src/economy";
import type { Balances, Board, ClothesId, Currency } from "../src/economy";
import { LANGUAGES } from "../src/languages";
import { findChapter } from "../src/reading";
import { pickFair } from "../src/sarvam";
import type { Ai } from "../src/sarvam";
import { audioParts, cutText } from "../src/text";
import { translateLines, translateQuiz } from "../src/translation";
import { createPasskey } from "./authenticator";
import { createBookSource } from "./book-source";

const MINUTE = 60_000;
const newKey = () => crypto.randomUUID();
const bearer = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

let app: AppType;
let now: Date;
let spoken: Array<string>;
let translated: Array<string>;
let quizzesWritten: number;
/** Marks every line, the way a translation changes every line but keeps the line breaks. */
const markLines = (text: string, language: string) =>
  text
    .split("\n")
    .map((line) => `${language} ${line}`)
    .join("\n");
let source: ReturnType<typeof createBookSource>;
let bookshelf: ReturnType<typeof createBookshelf>;
const unused = () => Promise.reject(new Error("not used here"));
const ai: Ai = {
  listen: unused,
  writeTodo: unused,
  writeTodos: unused,
  readDocument: unused,
  checkPhoto: unused,
  nameWorkout: unused,
  unstick: unused,
  speak: async (text) => {
    spoken.push(text);
    return Buffer.from("mp3");
  },
  translate: async (text, language) => {
    translated.push(text);
    return markLines(text, language);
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
  await db.execute(
    sql`truncate ${users}, ${challenges}, ${chapterAudio}, ${chapterTranslations}, ${quizzes}, ${quizTranslations}, ${books} cascade`,
  );
  now = new Date("2026-12-25T06:00:00Z");
  spoken = [];
  translated = [];
  quizzesWritten = 0;
  source = createBookSource();
  bookshelf = createBookshelf(db, source);
  app = createApp(db, { passkeyDomain: "localhost", bookshelf, ai, clock: () => now });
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
const addGlass = (phone: ReturnType<typeof bearer>, key = newKey()) =>
  api().water.$post({ json: { key } }, phone);
/** As if all glasses but the last were drunk before now, far enough apart to count. */
const drink = async (phone: ReturnType<typeof bearer>, glasses: number) => {
  const today = now;
  for (let left = glasses - 1; left >= 0; left -= 1) {
    now = new Date(today.getTime() - left * WATER_WAIT_SECONDS * 1000);
    expect((await addGlass(phone)).status).toBe(200);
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
/** Coins from things that are too much work for a test. */
const give = async (phone: ReturnType<typeof bearer>, coins: Partial<Balances>) => {
  const { username } = await me(phone);
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.username, username));
  if (!user) {
    throw new Error("nobody to give coins to");
  }
  const row = { userId: user.id, reason: "todo" as const, day: dayOf(now) };
  await db
    .insert(ledger)
    .values(
      CURRENCIES.map((currency) => ({ ...row, currency, amount: coins[currency] ?? 0, key: newKey() })),
    );
};
const buy = (
  phone: ReturnType<typeof bearer>,
  expectedCost: number,
  key = newKey(),
  minutes: 5 | 10 = 5,
  coins: Array<Currency> = ["health", "mind"],
) => api().unlocks.$post({ json: { key, minutes, coins, expectedCost } }, phone);

const call = async (phone: ReturnType<typeof bearer>, key = newKey()) => {
  const response = await api().calls.$post({ json: { key } }, phone);
  if (response.status !== 200) {
    throw new Error(`call refused: ${response.status}`);
  }
  return response.json();
};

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
    expect(water).toMatchObject({ glasses: 8, cap: 6 });
    expect(balances.health).toBe(6);
  });

  test("a retried request counts once, and is not told to wait", async () => {
    const phone = await signUp();
    const key = newKey();
    await addGlass(phone, key);
    expect((await addGlass(phone, key)).status).toBe(200);
    expect((await me(phone)).water.glasses).toBe(1);
  });

  test("the next glass has to wait, and the phone knows for how long", async () => {
    const phone = await signUp();
    const all = { seconds: WATER_WAIT_SECONDS };
    expect((await me(phone)).water.wait).toEqual({ ...all, left: 0 });

    await addGlass(phone);
    advance(1500);
    expect((await me(phone)).water.wait).toEqual({ ...all, left: WATER_WAIT_SECONDS - 1 });
    const refused = await addGlass(phone);
    expect(refused.status).toBe(429);
    expect(await refused.json()).toEqual({ error: "too_soon" });
    expect((await me(phone)).water.glasses).toBe(1);

    advance(WATER_WAIT_SECONDS * 1000 - 1500);
    expect((await me(phone)).water.wait).toEqual({ ...all, left: 0 });
    expect((await addGlass(phone)).status).toBe(200);
  });

  test("tapping twice at the same moment adds one glass", async () => {
    const phone = await signUp();
    const statuses = await Promise.all([addGlass(phone), addGlass(phone)]);
    expect(statuses.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([200, 429]);
  });

  test("midnight does not end the wait, and other people do not share it", async () => {
    const phone = await signUp();
    now = new Date("2026-12-25T18:29:00Z"); // 23:59 IST
    await addGlass(phone);
    advance(2 * MINUTE);
    expect((await addGlass(phone)).status).toBe(429);
    expect((await addGlass(await signUp("meera_dev"))).status).toBe(200);
  });

  test("the limit resets at midnight in India", async () => {
    const phone = await signUp();
    now = new Date("2026-12-25T18:29:00Z"); // 23:59 IST
    await drink(phone, 6);
    advance(WATER_WAIT_SECONDS * 1000);
    await drink(phone, 1);
    const { water, balances, streak } = await me(phone);
    expect(water.glasses).toBe(1);
    expect(balances.health).toBe(7);
    expect(streak).toBe(2);
  });
});

describe("calls", () => {
  test("pays for two a day, and keeps the third for no coins", async () => {
    const phone = await signUp();
    expect((await me(phone)).calls).toEqual({ reward: 1, paid: 0, limit: 2 });
    expect(await call(phone)).toEqual({ earned: 1, paid: 1, limit: 2 });
    expect(await call(phone)).toEqual({ earned: 1, paid: 2, limit: 2 });
    expect(await call(phone)).toEqual({ earned: 0, paid: 2, limit: 2 });
    const { balances, calls } = await me(phone);
    expect(balances.charisma).toBe(2);
    expect(calls.paid).toBe(2);
  });

  test("the same key pays once and gets the same answer", async () => {
    const phone = await signUp();
    const key = newKey();
    const first = await call(phone, key);
    expect(await call(phone, key)).toEqual(first);
    expect((await me(phone)).balances.charisma).toBe(1);
  });

  test("a key that paid nothing still pays nothing the next day", async () => {
    const phone = await signUp();
    now = new Date("2026-12-25T18:00:00Z"); // 23:30 IST
    await call(phone);
    await call(phone);
    const key = newKey();
    expect((await call(phone, key)).earned).toBe(0);
    advance(60 * MINUTE);
    expect((await call(phone, key)).earned).toBe(0);
  });

  test("two at once with one left pay once", async () => {
    const phone = await signUp();
    await call(phone);
    const both = await Promise.all([call(phone), call(phone)]);
    expect(both.reduce((total, { earned }) => total + earned, 0)).toBe(1);
    expect((await me(phone)).balances.charisma).toBe(2);
  });

  test("the limit resets at midnight in India", async () => {
    const phone = await signUp();
    now = new Date("2026-12-25T18:29:00Z"); // 23:59 IST
    await call(phone);
    await call(phone);
    advance(2 * MINUTE);
    expect(await call(phone)).toEqual({ earned: 1, paid: 1, limit: 2 });
    expect((await me(phone)).streak).toBe(2);
  });

  test("refuses anything more than the key", async () => {
    const phone = await signUp();
    for (const extra of [{ name: "Amma" }, { phone: "+919820123456" }, { seconds: 200 }, { at: 1 }]) {
      const json = { key: newKey(), ...extra };
      expect((await api().calls.$post({ json }, phone)).status).toBe(400);
    }
    expect((await me(phone)).calls.paid).toBe(0);
  });
});

const dress = (phone: ReturnType<typeof bearer>, ids: Array<ClothesId>, expectedCost: number) =>
  api().clothes.$post({ json: { ids, expectedCost } }, phone);

describe("clothes for the cat", () => {
  test("are paid for once and then stay theirs", async () => {
    const phone = await signUp();
    await give(phone, { mind: 15, strength: 5 });
    const taps = await Promise.all([
      dress(phone, ["turban", "moustache"], 16),
      dress(phone, ["turban", "moustache"], 16),
    ]);
    expect(taps.map((tap) => tap.status)).toEqual([200, 200]);
    const { balances, clothes, streak, recent } = await me(phone);
    expect(balances).toMatchObject({ mind: 3, strength: 1 });
    expect(clothes.owned.toSorted()).toEqual(["moustache", "turban"]);
    // Spending is not a task.
    expect({ streak, earned: recent.length }).toEqual({ streak: 1, earned: 2 });
  });

  test("are refused with too few coins or an old price, and then nothing is taken", async () => {
    const phone = await signUp();
    await give(phone, { mind: 12, strength: 3 });
    const short = await dress(phone, ["turban", "moustache"], 16);
    expect(await short.json()).toEqual({ error: "not_enough_coins" });
    const old = await dress(phone, ["turban"], 11);
    expect(await old.json()).toEqual({ error: "price_changed" });
    expect([short.status, old.status]).toEqual([409, 409]);
    expect(await me(phone)).toMatchObject({ balances: { mind: 12, strength: 3 }, clothes: { owned: [] } });
  });

  test("belong to one person, and unknown ones are refused", async () => {
    const phone = await signUp();
    await give(phone, { charisma: 3 });
    expect((await dress(phone, ["santa"], 3)).status).toBe(200);
    expect((await me(await signUp("someone_else"))).clothes.owned).toEqual([]);
    const unknown = await app.request("/clothes", {
      method: "POST",
      headers: { ...phone.headers, "Content-Type": "application/json" },
      body: JSON.stringify({ ids: ["toString"], expectedCost: 0 }),
    });
    expect(unknown.status).toBe(400);
  });
});

describe("unlocks", () => {
  test("spends coins, and refuses when there are too few", async () => {
    const phone = await signUp();
    await give(phone, { health: 3, mind: 9 });
    expect(await (await buy(phone, 4)).json()).toEqual({ minutes: 5, cost: 4 });
    expect((await me(phone)).balances).toEqual({ health: 1, mind: 7, strength: 0, charisma: 0 });
    // There is plenty of Mind, but a break needs both.
    const refused = await buy(phone, 4);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: "not_enough_coins" });
  });

  test("a double tap pays once", async () => {
    const phone = await signUp();
    await give(phone, { health: 6, mind: 6 });
    const key = newKey();
    const taps = await Promise.all([buy(phone, 4, key), buy(phone, 4, key)]);
    expect(taps.map((tap) => tap.status)).toEqual([200, 200]);
    expect((await me(phone)).balances).toMatchObject({ health: 4, mind: 4 });
    const found = await api().unlocks[":key"].$get({ param: { key } }, phone);
    expect(found.status).toBe(200);
  });

  test("two purchases cannot spend the same coins", async () => {
    const phone = await signUp();
    await give(phone, { health: 2, mind: 4 });
    const both = await Promise.all([buy(phone, 4), buy(phone, 4)]);
    expect(both.map((response) => response.status).toSorted((a, b) => a - b)).toEqual([200, 409]);
    expect((await me(phone)).balances).toMatchObject({ health: 0, mind: 2 });
  });

  test("five minutes take two different coins, and ten take three", async () => {
    const phone = await signUp();
    await give(phone, { mind: 20, health: 20, strength: 20, charisma: 20 });
    const wrong: Array<[5 | 10, Array<Currency>]> = [
      [5, ["mind"]],
      [5, ["mind", "mind"]],
      [5, ["mind", "health", "strength"]],
      [10, ["mind", "health"]],
      [10, ["mind", "health", "health"]],
    ];
    for (const [minutes, coins] of wrong) {
      expect((await buy(phone, 4, newKey(), minutes, coins)).status).toBe(400);
    }
    expect((await buy(phone, 2, newKey(), 5, ["strength", "charisma"])).status).toBe(200);
    expect((await buy(phone, 5, newKey(), 10, ["mind", "health", "charisma"])).status).toBe(200);
    expect((await me(phone)).balances).toEqual({ mind: 18, health: 18, strength: 19, charisma: 18 });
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

const ranks = async (phone: ReturnType<typeof bearer>, by: Board) => {
  const response = await api().ranks.$get({ query: { by } }, phone);
  if (response.status !== 200) {
    throw new Error(`/ranks failed: ${response.status}`);
  }
  return response.json();
};
/** Adds somebody who earned the same amount on each of these days. */
const addPlayer = async (username: string, days: Array<string>, amount = 1, currency: Currency = "mind") => {
  const [user] = await db.insert(users).values({ username }).returning({ id: users.id });
  if (user && days.length > 0) {
    const row = { userId: user.id, currency, amount, reason: "read" as const };
    await db.insert(ledger).values(days.map((day) => ({ ...row, day, key: newKey() })));
  }
};
const names = ({ players }: Awaited<ReturnType<typeof ranks>>) => players.map(({ username }) => username);

describe("ranks", () => {
  test("needs a session and a known board", async () => {
    expect((await api().ranks.$get({ query: { by: "score" } })).status).toBe(401);
    const { headers } = await signUp();
    expect((await app.request("/ranks?by=coins", { headers })).status).toBe(400);
    expect((await app.request("/ranks", { headers })).status).toBe(400);
  });

  test("a score is everything earned, and spending does not lower it", async () => {
    const phone = await signUp();
    await drink(phone, 5);
    await give(phone, { mind: 2 });
    expect((await buy(phone, 4)).status).toBe(200);
    expect((await me(phone)).balances).toMatchObject({ health: 3, mind: 0 });
    const { players, you } = await ranks(phone, "score");
    // Exact, so nothing else about a person can slip out.
    expect(players).toEqual([{ rank: 1, username: "arjun_dev", points: 7, streak: 1, strongest: "health" }]);
    expect(you).toEqual({ rank: 1, username: "arjun_dev", points: 7, streak: 1, strongest: "health" });
  });

  test("the strongest coin is the one earned most", async () => {
    const phone = await signUp();
    await drink(phone, 1);
    await addPlayer("priya_ai", ["2026-12-25", "2026-12-24"], 2, "charisma");
    const { players } = await ranks(phone, "score");
    expect(players.map(({ strongest }) => strongest)).toEqual(["charisma", "health"]);
  });

  test("a week starts on Monday at midnight in India", async () => {
    const phone = await signUp();
    now = new Date("2026-12-27T18:29:00Z");
    await drink(phone, 2);
    await addPlayer("last_sunday", ["2026-12-20"], 9);
    await addPlayer("this_monday", ["2026-12-21"], 1);
    const sunday = await ranks(phone, "week");
    expect(sunday.players.map(({ username, points }) => [username, points])).toEqual([
      ["arjun_dev", 2],
      ["this_monday", 1],
    ]);

    advance(MINUTE);
    expect((await ranks(phone, "week")).players).toEqual([]);
    advance(WATER_WAIT_SECONDS * 1000);
    await drink(phone, 1);
    expect((await ranks(phone, "week")).you).toMatchObject({ rank: 1, points: 1, streak: 2 });
    expect((await ranks(phone, "score")).you?.points).toBe(3);
  });

  test("streaks match streakOf, and today is not over yet", async () => {
    const histories: Record<string, Array<string>> = {
      through_today: ["2026-12-25", "2026-12-24", "2026-12-23", "2026-12-21"],
      through_yesterday: ["2026-12-24", "2026-12-23"],
      new_today: ["2026-12-25", "2026-12-23", "2026-12-22"],
      broken: ["2026-12-23", "2026-12-22", "2026-12-21"],
    };
    for (const [username, days] of Object.entries(histories)) {
      await addPlayer(username, days);
    }
    const phone = await signUp();
    const { players } = await ranks(phone, "streak");
    expect(players.map(({ username, streak }) => [username, streak])).toEqual([
      ["through_today", 3],
      ["through_yesterday", 2],
      ["new_today", 1],
    ]);
    for (const { username, streak } of (await ranks(phone, "score")).players) {
      expect(streak).toBe(streakOf(histories[username] ?? [], now));
    }
  });

  test("ties go to the other number and then to the username", async () => {
    await addPlayer("zoya", ["2026-12-25"], 4);
    await addPlayer("bela", ["2026-12-25"], 4);
    await addPlayer("mira", ["2026-12-25", "2026-12-24"], 2);
    await addPlayer("tara", ["2026-12-25", "2026-12-24"], 1);
    const phone = await signUp();
    expect(names(await ranks(phone, "score"))).toEqual(["mira", "bela", "zoya", "tara"]);
    expect(names(await ranks(phone, "streak"))).toEqual(["mira", "tara", "bela", "zoya"]);
  });

  test("the list is cut off, but the caller still sees their own rank", async () => {
    for (let index = 0; index <= RANKS_SHOWN; index += 1) {
      await addPlayer(`player_${index}`, ["2026-12-25"], 10 + index);
    }
    const phone = await signUp();
    await drink(phone, 1);
    const { players, you } = await ranks(phone, "score");
    expect(players).toHaveLength(RANKS_SHOWN);
    expect(names({ players, you })).not.toContain("arjun_dev");
    expect(you).toMatchObject({ rank: RANKS_SHOWN + 2, points: 1 });
  });

  test("somebody with nothing on a board has no rank and is not listed", async () => {
    await addPlayer("idle_user", []);
    const phone = await signUp();
    for (const by of ["score", "streak", "week"] as const) {
      expect(await ranks(phone, by)).toEqual({
        players: [],
        you: { rank: null, username: "arjun_dev", points: 0, streak: 0, strongest: null },
      });
    }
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

  test("everything pays double while the agent works, and breaks cost the same", async () => {
    const phone = await signUp();
    const { laptop } = await pair(phone);
    await report(laptop, "working");
    expect(await me(phone)).toMatchObject({ rewardMultiplier: 2, priceMultiplier: 1 });
    await call(phone);
    await drink(phone, 1);
    expect((await me(phone)).balances).toMatchObject({ charisma: 2, health: 2 });
    await give(phone, { health: 6, mind: 6 });
    expect(await (await buy(phone, 2)).json()).toEqual({ error: "price_changed" });
    expect((await buy(phone, 4)).status).toBe(200);
    await report(laptop, "idle");
    expect((await me(phone)).rewardMultiplier).toBe(1);
    await call(phone);
    expect((await me(phone)).balances.charisma).toBe(3);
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
    await call(phone);
    await call(phone);
    advance(MINUTE);
    await report(laptop, "idle");
    expect((await me(phone)).recap).toMatchObject({ laptop: "MacBook", seconds: 120, earned: 4 });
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

type BookQuery = { genre?: "Mystery"; query?: string };
const listBooks = async (phone: ReturnType<typeof bearer>, query: BookQuery) => {
  const response = await api().books.$get({ query }, phone);
  if (response.status !== 200) {
    throw new Error(`/books failed: ${response.status}`);
  }
  return (await response.json()).books.map(({ title }) => title);
};
const openBook = (phone: ReturnType<typeof bearer>, id: number) =>
  api().books[":id"].$get({ param: { id: String(id) } }, phone);

describe("library", () => {
  test("shows the featured books, and finds others by title, author or genre", async () => {
    const phone = await signUp();
    await bookshelf.stock(now, 0);
    expect(await listBooks(phone, {})).toEqual(["Pride and Prejudice", "Dracula"]);
    expect(await listBooks(phone, { query: "bronte" })).toEqual(["Shirley"]);
    expect(await listBooks(phone, { query: "PREJUDICE austen" })).toEqual(["Pride and Prejudice"]);
    expect(await listBooks(phone, { genre: "Mystery" })).toEqual(["Dracula", "The Red House"]);
    expect(await listBooks(phone, { query: "vorurteil" })).toEqual([]);
    expect(await listBooks(phone, { query: "%" })).toHaveLength(2);
  });

  test("the catalogue is loaded once a week, and keeps what was downloaded", async () => {
    await bookshelf.stock(now, 0);
    await bookshelf.stock(now, 0);
    expect(source.calls.catalogue).toBe(1);
    advance(8 * 24 * 60 * MINUTE);
    await bookshelf.stock(now, 0);
    expect(source.calls.catalogue).toBe(2);
    expect(source.calls.pages).toEqual([1342, 345]);
  });

  test("a book is downloaded once, even when two people open it together", async () => {
    const phone = await signUp();
    await bookshelf.stock(now, 0);
    const both = await Promise.all([openBook(phone, 30), openBook(phone, 30)]);
    expect(both.map(({ status }) => status)).toEqual([200, 200]);
    await openBook(phone, 30);
    expect(source.calls.pages.filter((id) => id === 30)).toHaveLength(1);
    const found = await openBook(phone, 1342);
    expect(await found.json()).toMatchObject({
      title: "Pride and Prejudice",
      author: "Jane Austen",
      genre: "Romance",
      summary: "About book 1342.",
      started: false,
      nextChapterId: "1342-1",
      contents: [{ title: "Chapter I" }, { title: "Chapter II" }, { title: "Chapter III" }],
    });
  });

  test("a failed download can be tried again, and does not use up the limit", async () => {
    const phone = await signUp();
    await bookshelf.stock(now, 0);
    source.fail = true;
    for (let attempt = 0; attempt <= DAILY_LIMITS.book; attempt += 1) {
      expect((await openBook(phone, 30)).status).toBe(503);
    }
    source.fail = false;
    expect((await openBook(phone, 30)).status).toBe(200);
    expect((await openBook(phone, 999)).status).toBe(404);
  });

  test("covers are fetched once, also when there is none", async () => {
    const phone = await signUp();
    await bookshelf.stock(now, 0);
    const cover = (id: string) => api().books[":id"].cover.$get({ param: { id } }, phone);
    expect(await (await cover("1342")).text()).toBe("webp");
    expect((await cover("30")).status).toBe(404);
    expect((await cover("30")).status).toBe(404);
    expect(source.calls.covers.filter((id) => id === 30)).toHaveLength(1);
  });

  test("a book can be taken off the shelf, and opening it again brings it back", async () => {
    const phone = await signUp();
    const other = await signUp("someone_else");
    await bookshelf.stock(now, 0);
    const shelf = async (who = phone) =>
      (await (await api().shelf.$get({}, who)).json()).reading.map(({ id }) => id);
    const open = (id: string, who = phone) =>
      api().chapters[":id"].$get({ param: { id }, query: { language: "en-IN" } }, who);
    await open("1342-1");
    advance(MINUTE);
    await open("345-1");
    await open("345-1", other);
    const take = () => api().shelf[":id"].$delete({ param: { id: "345" } }, phone);
    expect((await take()).status).toBe(200);
    expect(await shelf()).toEqual([1342]);
    expect(await shelf(other)).toEqual([345]);
    expect((await take()).status).toBe(200);
    await open("345-1");
    expect(await shelf()).toEqual([345, 1342]);
  });

  test("the shelf remembers the chapter, and drops a finished book", async () => {
    const phone = await signUp();
    await bookshelf.stock(now, 0);
    const shelf = async () => (await api().shelf.$get({}, phone)).json();
    const read = async (id: string) => {
      await api().chapters[":id"].$get({ param: { id }, query: {} }, phone);
      advance(5 * MINUTE);
      return (await api().chapters[":id"].finish.$post({ param: { id } }, phone)).status;
    };
    expect((await shelf()).reading).toEqual([]);
    expect(await read("1342-1")).toBe(200);
    await api().chapters[":id"].$get({ param: { id: "345-2" }, query: {} }, phone);
    const { reading, chaptersToday } = await shelf();
    expect(chaptersToday).toBe(1);
    expect(reading).toMatchObject([
      { title: "Dracula", chapterId: "345-2", done: 0 },
      { title: "Pride and Prejudice", chapterId: "1342-2", chapter: "Chapter II", done: 1, chapters: 3 },
    ]);
    expect([await read("1342-2"), await read("1342-3")]).toEqual([200, 200]);
    expect((await shelf()).reading.map(({ id }) => id)).toEqual([345]);
  });
});

describe("reading", () => {
  const param = { id: "1342-1" };
  beforeEach(() => bookshelf.stock(now, 0));

  test("a chapter pays once a day, and only after enough time to read it", async () => {
    const phone = await signUp();
    expect((await api().chapters[":id"].finish.$post({ param }, phone)).status).toBe(409);
    await api().chapters[":id"].$get({ param, query: {} }, phone);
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
      expect.objectContaining({ id: "1342-1", readToday: true, quizToday: false }),
    );
  });

  test("the same minutes cannot pay for two chapters", async () => {
    const phone = await signUp();
    for (const id of ["1342-1", "1342-2"]) {
      await api().chapters[":id"].$get({ param: { id }, query: {} }, phone);
    }
    advance(5 * MINUTE);
    const finish = async (id: string) =>
      (await api().chapters[":id"].finish.$post({ param: { id } }, phone)).status;
    expect([await finish("1342-1"), await finish("1342-2")]).toEqual([200, 409]);
    advance(5 * MINUTE);
    expect(await finish("1342-2")).toBe(200);
  });

  test("audio is made once, even when two people ask together", async () => {
    const phone = await signUp();
    const listen = (part = "0") =>
      api().chapters[":id"].audio[":part"].$get({ param: { ...param, part }, query: {} }, phone);
    const both = await Promise.all([listen(), listen()]);
    expect(both.map((response) => response.status)).toEqual([200, 200]);
    expect(await (await listen()).text()).toBe("mp3");
    expect(spoken).toHaveLength(1);
    expect((await listen("99")).status).toBe(503);
  });

  test("new quizzes stop at the daily limit, and saved ones stay open", async () => {
    const phone = await signUp();
    await db.execute(
      sql`insert into daily_usage select id, '2026-12-25', 'quiz', ${DAILY_LIMITS.quiz - 1} from ${users}`,
    );
    const quiz = async (id: string) =>
      (await api().chapters[":id"].quiz.$get({ param: { id }, query: {} }, phone)).status;
    expect([await quiz("1342-1"), await quiz("1342-2"), await quiz("1342-1")]).toEqual([200, 429, 200]);
    advance(24 * 60 * MINUTE);
    expect(await quiz("1342-2")).toBe(200);
  });

  test("audio parts fit Bulbul's limit and lose no text", () => {
    const sentence = "It is a truth universally acknowledged, that a man must be in want of a wife. ";
    const paragraphs = ["Short.", sentence.repeat(90).trim(), "word ".repeat(900).trim(), "x".repeat(5000)];
    const parts = audioParts(paragraphs);
    expect(Math.max(...parts.map((part) => part.length))).toBeLessThanOrEqual(2500);
    expect(parts.join("").replaceAll(/\s/g, "")).toBe(paragraphs.join("").replaceAll(/\s/g, ""));
    expect(parts[0]?.endsWith("in want of a wife.")).toBe(true);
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
    const quiz = await api().chapters[":id"].quiz.$get({ param, query: {} }, phone);
    expect(await quiz.text()).not.toContain("answer");
    const hand = async (answers: Array<number>) =>
      (await api().chapters[":id"].quiz.$post({ param, query: {}, json: { answers } }, phone)).json();
    expect(await hand([0, 1, 0, 0])).toMatchObject({ correct: 2, passed: false, earned: 0 });
    expect(await hand([0, 1, 2, 0])).toMatchObject({ correct: 3, passed: true, earned: 2 });
    expect(await hand([0, 1, 2, 3])).toMatchObject({ correct: 4, passed: true, earned: 0 });
    await api().chapters[":id"].quiz.$get({ param, query: {} }, phone);
    expect(quizzesWritten).toBe(1);
  });
});

describe("reading in other languages", () => {
  const param = { id: "1342-1" };
  beforeEach(() => bookshelf.stock(now, 0));
  const hindi = { param, query: { language: "hi-IN" } } as const;

  test("a chapter is translated once, paragraph by paragraph, and stays in English by default", async () => {
    const phone = await signUp();
    const open = () => api().chapters[":id"].$get(hindi, phone);
    const both = await Promise.all([open(), open()]);
    expect(both.map((response) => response.status)).toEqual([200, 200]);
    const paid = translated.length;
    const chapter = await findChapter(db, "1342-1");
    const saved = await open();
    if (saved.status !== 200) {
      throw new Error(`the translation did not open: ${saved.status}`);
    }
    const hindiChapter = await saved.json();
    expect(hindiChapter).toMatchObject({
      title: chapter?.title ?? "",
      chapter: `hi-IN ${chapter?.chapter}`,
    });
    // A paragraph over Sarvam's limit is sent in pieces, and each piece gets a mark.
    const unmarked = hindiChapter.paragraphs.map((paragraph) => paragraph.replaceAll("hi-IN ", ""));
    expect(unmarked).toEqual(chapter?.paragraphs ?? []);
    expect(hindiChapter.paragraphs.every((paragraph) => paragraph.startsWith("hi-IN "))).toBe(true);
    expect(translated).toHaveLength(paid);
    const english = await api().chapters[":id"].$get({ param, query: {} }, phone);
    expect(await english.json()).toMatchObject({ paragraphs: chapter?.paragraphs ?? [] });
    expect(translated).toHaveLength(paid);
  });

  test("the audio reads the translation, and each language keeps its own", async () => {
    const phone = await signUp();
    const listen = (language: "en-IN" | "hi-IN") =>
      api().chapters[":id"].audio[":part"].$get(
        { param: { id: "1342-1", part: "0" }, query: { language } },
        phone,
      );
    for (const language of ["hi-IN", "en-IN", "hi-IN"] as const) {
      expect((await listen(language)).status).toBe(200);
    }
    expect(spoken).toHaveLength(2);
    expect(spoken[0]).toStartWith("hi-IN ");
    expect(spoken[1]).not.toContain("hi-IN");
  });

  test("a translated quiz has the same answers, and cannot be used to earn twice", async () => {
    const phone = await signUp();
    const quiz = await api().chapters[":id"].quiz.$get(hindi, phone);
    expect(await quiz.json()).toContainEqual({
      question: "hi-IN Question 0",
      options: ["hi-IN a", "hi-IN b", "hi-IN c", "hi-IN d"],
    });
    const answers = { answers: [0, 1, 2, 3] };
    const first = await api().chapters[":id"].quiz.$post({ ...hindi, json: answers }, phone);
    expect(await first.json()).toMatchObject({ correct: 4, earned: 2 });
    const again = await api().chapters[":id"].quiz.$post({ param, query: {}, json: answers }, phone);
    expect(await again.json()).toMatchObject({ correct: 4, earned: 0 });
    expect(quizzesWritten).toBe(1);
  });

  test("new translations stop at the daily limit, but saved ones stay free", async () => {
    const phone = await signUp();
    const open = async (id: string, language: (typeof LANGUAGES)[number]) =>
      (await api().chapters[":id"].$get({ param: { id }, query: { language } }, phone)).status;
    const wanted = ["1342-1", "1342-2", "1342-3"].flatMap((id) =>
      LANGUAGES.filter((language) => language !== "en-IN").map((language) => ({ id, language })),
    );
    const statuses: Array<number> = [];
    for (const { id, language } of wanted) {
      statuses.push(await open(id, language));
    }
    expect(statuses.filter((status) => status === 200)).toHaveLength(DAILY_LIMITS.translation);
    expect(statuses.at(-1)).toBe(429);
    expect(await open("1342-1", "hi-IN")).toBe(200);
    expect(await open("1342-3", "en-IN")).toBe(200);
    advance(24 * 60 * MINUTE);
    expect(await open("1342-3", "te-IN")).toBe(200);
  });

  test("a failed translation is not saved or counted, and English still opens", async () => {
    const broken: Ai = { ...ai, translate: () => Promise.reject(new Error("offline")) };
    app = createApp(db, { passkeyDomain: "localhost", bookshelf, ai: broken, clock: () => now });
    const phone = await signUp();
    for (let attempt = 0; attempt <= DAILY_LIMITS.translation; attempt += 1) {
      expect((await api().chapters[":id"].$get(hindi, phone)).status).toBe(503);
    }
    expect((await api().chapters[":id"].$get({ param, query: {} }, phone)).status).toBe(200);
    const unknown = await app.request("/chapters/1342-1?language=fr-FR", phone);
    expect(unknown.status).toBe(400);
  });

  test("paragraphs still match when the translator merges lines", async () => {
    const merging = {
      translate: async (text: string, language: string) => markLines(text.replaceAll("\n", " "), language),
    };
    expect(await translateLines(merging, ["One.", "Two."], "ta-IN")).toEqual(["ta-IN One.", "ta-IN Two."]);
    const poem = ["Roses\nViolets", "Prose."];
    for (const translate of [merging.translate, ai.translate]) {
      expect(await translateLines({ translate }, poem, "ta-IN")).toEqual([
        "ta-IN Roses\nta-IN Violets",
        "ta-IN Prose.",
      ]);
    }
  });

  test("a paragraph longer than the limit is cut between sentences and stays one paragraph", async () => {
    const long = "A short sentence. ".repeat(300).trim();
    const pieces = cutText(long, 1900);
    expect(pieces.every((piece) => piece.length <= 1900 && piece.endsWith("."))).toBe(true);
    expect(pieces.join(" ")).toBe(long);
    expect(await translateLines({ translate: async (text) => text }, [long, "End."], "bn-IN")).toEqual([
      long,
      "End.",
    ]);
  });

  test("a question stays in English when two of its options would read the same", async () => {
    const question = {
      question: "Where?",
      options: ["home", "house", "inn", "road"],
      answer: 0,
      why: "Text.",
    };
    const quiz = [question, question, question, question];
    const same = { translate: async (text: string) => text.replaceAll("house", "home") };
    expect(await translateQuiz(same, quiz, "gu-IN")).toEqual(quiz);
  });
});

test("a streak survives until the day is over, and a gap ends it", () => {
  const today = new Date("2026-12-25T06:00:00Z");
  expect(streakOf(["2026-12-24", "2026-12-23"], today)).toBe(2);
  expect(streakOf(["2026-12-25", "2026-12-23"], today)).toBe(1);
  expect(streakOf(["2026-12-23"], today)).toBe(0);
});
