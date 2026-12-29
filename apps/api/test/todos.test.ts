import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { testClient } from "hono/testing";
import { PDFDocument } from "pdf-lib";

import type { AppType } from "../src/app";
import { createApp } from "../src/app";
import { BilledError } from "../src/billed-error";
import { createBookshelf } from "../src/bookshelf";
import { dailyUsage, ledger, sessions, todoHints, todos, users } from "../src/db/schema";
import type { Document } from "../src/documents";
import { DAILY_LIMITS, DOCUMENT_BYTES, DOCUMENT_PAGES, TODOS_PAID_DAILY, addDays } from "../src/economy";
import type { Ai } from "../src/sarvam";
import type {
  DocumentRequest,
  DocumentTodo,
  Hint,
  StuckRequest,
  TodoRequest,
  TodoText,
} from "../src/todo-ai";
import { readTodos } from "../src/todo-ai";
import { hashToken } from "../src/tokens";
import { createBookSource } from "./book-source";

const TODAY = "2026-12-25";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const unused = () => Promise.reject(new Error("not used here"));

const db = drizzle(new PGlite());
let app: AppType;
let now: Date;
let asked: Array<TodoRequest>;
let answer: TodoText | { refusal: string } | Error;
let sent: Array<Document>;
let text: string | undefined;
let read: Array<DocumentRequest>;
let found: { todos: Array<DocumentTodo> } | { refusal: string } | Error;
let verdict: { done: boolean; reason: string } | Error;
let photosChecked: number;
let reasonIn: string | undefined;
let stuckOn: Array<StuckRequest>;
let hint: Hint | Error;

const orThrow = <Value>(value: Value | Error) => {
  if (value instanceof Error) {
    throw value;
  }
  return value;
};
const ai: Ai = {
  speak: unused,
  translate: unused,
  writeQuiz: unused,
  listen: unused,
  nameWorkout: unused,
  readDocument: async (document) => {
    sent.push(document);
    return text;
  },
  writeTodos: async (request) => {
    read.push(request);
    return orThrow(found);
  },
  writeTodo: async (request) => {
    asked.push(request);
    return orThrow(answer);
  },
  unstick: async (request) => {
    stuckOn.push(request);
    await Bun.sleep(5);
    return orThrow(hint);
  },
  checkPhoto: async (_todo, _jpeg, language) => {
    reasonIn = language;
    photosChecked += 1;
    const answered = orThrow(verdict);
    await Bun.sleep(5);
    return answered;
  },
};

beforeAll(async () => {
  await migrate(db, { migrationsFolder: `${import.meta.dir}/../drizzle` });
});

beforeEach(async () => {
  await db.execute(sql`truncate ${users} cascade`);
  now = new Date(`${TODAY}T06:00:00Z`);
  asked = [];
  answer = {
    title: "Clean the room",
    proof: "Clean the room and take a photo of the tidy space.",
    currency: "health",
    due: null,
    time: null,
  };
  sent = [];
  text = "1. Read chapter 4. 2. Draw a plant cell.";
  read = [];
  found = {
    todos: [
      { title: "Read chapter 4", proof: "Read it and photograph your notes.", currency: "mind", due: null },
      { title: "Draw a plant cell", proof: "Photograph the drawing.", currency: "mind", due: "2026-12-30" },
    ],
  };
  verdict = { done: true, reason: "The room looks tidy." };
  photosChecked = 0;
  reasonIn = undefined;
  stuckOn = [];
  hint = { step: "Clear one chair and photograph it.", note: "One chair is enough for now." };
  app = createApp(db, {
    passkeyDomain: "localhost",
    bookshelf: createBookshelf(db, createBookSource()),
    ai,
    clock: () => now,
  });
});

const api = () => testClient(app).todos;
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

const draft = async (phone: Phone, words = "room saaf karna hai") => {
  const response = await api().drafts.$post({ json: { words } }, phone);
  if (response.status !== 200) {
    throw new Error(`no draft: ${response.status}`);
  }
  return response.json();
};
const save = (phone: Phone, id: string, due = TODAY) =>
  api()[":id"].save.$post({ param: { id }, json: { due } }, phone);
const add = async (phone: Phone, due = TODAY) => {
  const { id } = await draft(phone);
  expect((await save(phone, id, due)).status).toBe(200);
  return id;
};
const prove = (phone: Phone, id: string, photo: Uint8Array<ArrayBuffer> = JPEG) =>
  app.request(`/todos/${id}/photo`, { method: "POST", headers: phone.headers, body: photo });
const list = async (phone: Phone) => {
  const response = await api().$get({}, phone);
  if (response.status !== 200) {
    throw new Error(`no list: ${response.status}`);
  }
  return response.json();
};
const coins = async (phone: Phone) => {
  const rows = await db.select().from(ledger).where(eq(ledger.userId, phone.id));
  return rows.map(({ currency, amount, reason }) => `${amount} ${currency} ${reason}`);
};

test("days are added across months and years", () => {
  expect(addDays("2026-12-25", 0)).toBe("2026-12-25");
  expect(addDays("2026-12-25", 30)).toBe("2027-01-24");
  expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
});

describe("writing", () => {
  test("a draft is not on the list until it is saved", async () => {
    const phone = await signIn();
    const written = await draft(phone);
    expect(written).toMatchObject({ title: "Clean the room", currency: "health", due: TODAY });
    expect((await list(phone)).todos).toEqual([]);
    await save(phone, written.id, "2026-12-27");
    expect((await list(phone)).todos).toMatchObject([
      { id: written.id, title: "Clean the room", due: "2026-12-27", reward: 2, doneOn: null },
    ]);
  });

  test("a new draft replaces the one that was never saved", async () => {
    const phone = await signIn();
    const first = await draft(phone);
    await draft(phone);
    expect((await save(phone, first.id)).status).toBe(404);
    expect(await db.select().from(todos)).toHaveLength(1);
  });

  test("a refusal says why and saves nothing", async () => {
    const phone = await signIn();
    answer = { refusal: "Log water with the water button instead." };
    const response = await api().drafts.$post({ json: { words: "paani peena hai" } }, phone);
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      error: "refused",
      reason: "Log water with the water button instead.",
    });
    expect(await db.select().from(todos)).toEqual([]);
  });

  test("the due date the AI heard is kept within the next 30 days", async () => {
    const phone = await signIn();
    const text = { title: "Read", proof: "Photograph the book.", currency: "mind" } as const;
    for (const [heard, due] of [
      ["2026-12-28", "2026-12-28"],
      ["2026-12-01", TODAY],
      ["2027-12-01", "2027-01-24"],
    ] as const) {
      answer = { ...text, due: heard, time: null };
      expect((await draft(phone)).due).toBe(due);
    }
  });

  test("the time the AI heard goes to the phone, and one that has passed means tomorrow", async () => {
    const phone = await signIn();
    const text = { title: "Read", proof: "Photograph the book.", currency: "mind" } as const;
    now = new Date(`${TODAY}T13:30:00Z`);
    for (const [due, time, expected] of [
      [null, "21:15", TODAY],
      [null, "19:00", "2026-12-26"],
      [null, "07:30", "2026-12-26"],
      [TODAY, "07:30", TODAY],
      ["2026-12-28", "07:30", "2026-12-28"],
      [null, null, TODAY],
    ] as const) {
      answer = { ...text, due, time };
      expect(await draft(phone)).toMatchObject({ due: expected, time });
    }
    expect(asked.at(-1)).toMatchObject({ today: TODAY, clock: "19:00" });
  });

  test("a change tells the AI the time so far, and keeps the day when it only moves the time", async () => {
    const phone = await signIn();
    const { id } = await draft(phone);
    const change = (time: string) =>
      api()[":id"].change.$post({ param: { id }, json: { words: "an hour later", time } }, phone);
    answer = { title: "Read", proof: "Photograph the book.", currency: "mind", due: null, time: "19:30" };
    const response = await change("18:30");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ due: TODAY, time: "19:30" });
    expect(asked.at(-1)?.previous?.time).toBe("18:30");
    expect((await change("7 baje")).status).toBe(400);
  });

  test("a change goes through the AI, and never changes the coin", async () => {
    const phone = await signIn();
    const { id } = await draft(phone);
    answer = {
      title: "Clean the desk",
      proof: "Photograph the clean desk.",
      currency: "strength",
      due: null,
      time: null,
    };
    const response = await api()[":id"].change.$post(
      { param: { id }, json: { words: "only the desk" } },
      phone,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      id,
      title: "Clean the desk",
      proof: "Photograph the clean desk.",
      currency: "health",
      due: TODAY,
      time: null,
    });
    expect(asked.at(-1)).toMatchObject({
      words: "only the desk",
      previous: { title: "Clean the room", due: TODAY },
    });
  });

  test("nothing changes after saving", async () => {
    const phone = await signIn();
    const id = await add(phone);
    const change = await api()[":id"].change.$post({ param: { id }, json: { words: "easier" } }, phone);
    expect(change.status).toBe(409);
    expect((await save(phone, id, "2026-12-30")).status).toBe(200);
    expect((await list(phone)).todos[0]).toMatchObject({ title: "Clean the room", due: TODAY });
  });

  test("it can be due from today until 30 days from now", async () => {
    const phone = await signIn();
    const { id } = await draft(phone);
    for (const due of ["2026-12-24", "2027-01-25"]) {
      expect((await save(phone, id, due)).status).toBe(422);
    }
    expect((await save(phone, id, "2027-01-24")).status).toBe(200);
  });

  test("the AI hears about open to-dos and today's finished ones, to spot repeats", async () => {
    const phone = await signIn();
    await prove(phone, await add(phone));
    answer = { title: "Buy milk", proof: "Photograph the milk.", currency: "health", due: null, time: null };
    await add(phone);
    await draft(phone);
    expect(asked.at(-1)?.others.toSorted()).toEqual(["Buy milk", "Clean the room"]);
    now = new Date("2026-12-26T06:00:00Z");
    await draft(phone);
    expect(asked.at(-1)?.others).toEqual(["Buy milk"]);
  });
});

describe("photos", () => {
  test("a photo by the due day pays 2, and a later one pays 1", async () => {
    const phone = await signIn();
    const [first, second] = [await add(phone), await add(phone)];
    // One minute before midnight in India, and one minute after it.
    now = new Date("2026-12-25T18:29:00Z");
    expect(await (await prove(phone, first)).json()).toEqual({ done: true, earned: 2 });
    now = new Date("2026-12-25T18:31:00Z");
    expect((await list(phone)).todos[0]).toMatchObject({ id: second, reward: 1 });
    expect(await (await prove(phone, second)).json()).toEqual({ done: true, earned: 1 });
    expect(await coins(phone)).toEqual(["2 health todo", "1 health todo"]);
  });

  test("a refused photo pays nothing and leaves the to-do open", async () => {
    const phone = await signIn();
    const id = await add(phone);
    verdict = { done: false, reason: "The bed is still messy." };
    expect(await (await prove(phone, id)).json()).toEqual({ done: false, reason: "The bed is still messy." });
    expect(await coins(phone)).toEqual([]);
    verdict = { done: true, reason: "" };
    expect(await (await prove(phone, id)).json()).toEqual({ done: true, earned: 2 });
  });

  test("a retry gets the same answer and is not checked or paid again", async () => {
    const phone = await signIn();
    const id = await add(phone);
    await prove(phone, id);
    now = new Date("2026-12-27T06:00:00Z");
    expect(await (await prove(phone, id)).json()).toEqual({ done: true, earned: 2 });
    expect(photosChecked).toBe(1);
    expect(await coins(phone)).toHaveLength(1);
  });

  test("a retry while the first photo is still being checked gets the same answer", async () => {
    const phone = await signIn();
    const id = await add(phone);
    const first = prove(phone, id);
    while (photosChecked === 0) {
      await Bun.sleep(1);
    }
    verdict = { done: false, reason: "Too dark." };
    const retry = prove(phone, id);
    expect(await (await first).json()).toEqual({ done: true, earned: 2 });
    expect(await (await retry).json()).toEqual({ done: true, earned: 2 });
  });

  test("two photos at the same moment pay once", async () => {
    const phone = await signIn();
    const id = await add(phone);
    const answers = await Promise.all([prove(phone, id), prove(phone, id)]);
    for (const response of answers) {
      expect(await response.json()).toEqual({ done: true, earned: 2 });
    }
    expect(await coins(phone)).toHaveLength(1);
  });

  test("only four a day are paid, even when they arrive together", async () => {
    const phone = await signIn();
    const ids: Array<string> = [];
    for (let count = 0; count <= TODOS_PAID_DAILY; count += 1) {
      ids.push(await add(phone, "2026-12-30"));
    }
    const results = await Promise.all(ids.map(async (id) => (await prove(phone, id)).json()));
    expect(results).toHaveLength(5);
    expect(results.filter((result) => Bun.deepEquals(result, { done: true, earned: 2 }))).toHaveLength(4);
    expect(results).toContainEqual({ done: true, earned: 0 });
    expect(await coins(phone)).toHaveLength(TODOS_PAID_DAILY);
    const { paid, todos: listed } = await list(phone);
    expect(paid).toEqual({ used: 4, limit: 4 });
    expect(listed).toHaveLength(5);
    const extra = await add(phone);
    expect((await list(phone)).todos.find(({ id }) => id === extra)?.reward).toBe(0);
    now = new Date("2026-12-26T06:00:00Z");
    expect((await list(phone)).todos.find(({ id }) => id === extra)?.reward).toBe(1);
  });

  test("a draft cannot be proved", async () => {
    const phone = await signIn();
    const { id } = await draft(phone);
    expect((await prove(phone, id)).status).toBe(409);
    expect(photosChecked).toBe(0);
  });

  test("only a JPEG of up to 2 MB is accepted", async () => {
    const phone = await signIn();
    const id = await add(phone);
    expect((await prove(phone, id, new TextEncoder().encode("not a photo"))).status).toBe(400);
    const large = new Uint8Array(1_900_000);
    large.set(JPEG);
    const tooLarge = new Uint8Array(2_200_000);
    tooLarge.set(JPEG);
    expect((await prove(phone, id, tooLarge)).status).toBe(413);
    expect((await prove(phone, id, large)).status).toBe(200);
  });
});

test("a to-do can be deleted until it is done", async () => {
  const phone = await signIn();
  const [open, done] = [await add(phone), await add(phone)];
  await prove(phone, done);
  const remove = (id: string) => api()[":id"].$delete({ param: { id } }, phone);
  expect((await remove(open)).status).toBe(200);
  expect((await remove(open)).status).toBe(404);
  expect((await remove(done)).status).toBe(409);
  expect((await list(phone)).todos).toHaveLength(1);
});

test("someone else's to-do does not exist", async () => {
  const [owner, other] = [await signIn(), await signIn("someone_else")];
  const id = await add(owner);
  const param = { id };
  expect((await prove(other, id)).status).toBe(404);
  expect((await save(other, id)).status).toBe(404);
  expect((await api()[":id"].change.$post({ param, json: { words: "x" } }, other)).status).toBe(404);
  expect((await api()[":id"].$delete({ param }, other)).status).toBe(404);
  expect((await list(other)).todos).toEqual([]);
  expect((await app.request("/todos")).status).toBe(401);
});

const use = (phone: Phone, kind: "todo" | "photo") =>
  db.insert(dailyUsage).values({ userId: phone.id, day: TODAY, kind, used: DAILY_LIMITS[kind] });

test("saving again after midnight still works when the first answer was lost", async () => {
  const phone = await signIn();
  const id = await add(phone);
  now = new Date("2026-12-25T18:31:00Z");
  expect((await save(phone, id)).status).toBe(200);
});

describe("limits", () => {
  test("writing and photos stop at the daily limit", async () => {
    const phone = await signIn();
    const id = await add(phone);
    await db.delete(dailyUsage);
    await use(phone, "todo");
    await use(phone, "photo");
    expect((await api().drafts.$post({ json: { words: "one more" } }, phone)).status).toBe(429);
    expect((await prove(phone, id)).status).toBe(429);
  });

  test("a failed AI call is not counted, and nothing is marked done", async () => {
    const phone = await signIn();
    const id = await add(phone);
    await db.delete(dailyUsage);
    answer = new Error("down");
    verdict = new Error("down");
    expect((await api().drafts.$post({ json: { words: "one more" } }, phone)).status).toBe(503);
    expect((await prove(phone, id)).status).toBe(503);
    expect((await db.select().from(dailyUsage)).map(({ used }) => used)).toEqual([0, 0]);
    expect((await list(phone)).todos[0]?.doneOn).toBeNull();
  });

  test("an answer nobody can use still counts, or it could be asked for without end", async () => {
    const phone = await signIn();
    answer = new BilledError("Every model failed");
    expect((await api().drafts.$post({ json: { words: "asdf" } }, phone)).status).toBe(503);
    expect((await db.select().from(dailyUsage)).map(({ used }) => used)).toEqual([1]);
  });
});

test("the AI answers in the language of the app, and in English to apps that send none", async () => {
  const phone = await signIn();
  const { id } = await draft(phone);
  expect(asked.at(-1)?.language).toBe("en-IN");
  expect((await save(phone, id)).status).toBe(200);
  verdict = { done: false, reason: "No room in the photo." };
  await prove(phone, id);
  expect(String(reasonIn)).toBe("en-IN");

  const marathi = await api().drafts.$post({ json: { words: "खोली साफ कर", language: "mr-IN" } }, phone);
  expect(marathi.status).toBe(200);
  expect(asked.at(-1)?.language).toBe("mr-IN");
  const photo = await app.request(`/todos/${id}/photo?language=od-IN`, {
    method: "POST",
    headers: phone.headers,
    body: JPEG,
  });
  expect(photo.status).toBe(200);
  expect(String(reasonIn)).toBe("od-IN");

  const unknown = await app.request("/todos/drafts", {
    method: "POST",
    headers: { ...phone.headers, "Content-Type": "application/json" },
    body: JSON.stringify({ words: "clean the room", language: "fr-FR" }),
  });
  expect(unknown.status).toBe(400);
});

const usedToday = async () => (await db.select().from(dailyUsage)).map(({ used }) => used);
const proofOf = async (phone: Phone, id: string) =>
  (await list(phone)).todos.find((todo) => todo.id === id)?.proof;

describe("stuck", () => {
  type Reason = StuckRequest["reason"];
  type InLanguage = StuckRequest["language"];
  const unstick = (phone: Phone, id: string, reason: Reason = "too_big", language: InLanguage = "en-IN") =>
    api()[":id"].unstick.$post({ param: { id }, json: { reason, language } }, phone);
  const shrink = (phone: Phone, id: string, language: InLanguage = "en-IN") =>
    api()[":id"].shrink.$post({ param: { id }, json: { language } }, phone);

  test("AI gets the to-do and gives one step, and nothing about the to-do changes", async () => {
    const phone = await signIn();
    const id = await add(phone);
    const before = await db.select().from(todos);
    const tooBig = await unstick(phone, id);
    expect(tooBig.status).toBe(200);
    expect(await tooBig.json()).toEqual({
      step: "Clear one chair and photograph it.",
      note: "One chair is enough for now.",
      minutes: 5,
      canShrink: true,
    });
    expect(await (await unstick(phone, id, "confusing")).json()).toMatchObject({
      minutes: 3,
      canShrink: false,
    });
    expect(stuckOn[0]).toEqual({
      title: "Clean the room",
      proof: "Clean the room and take a photo of the tidy space.",
      reason: "too_big",
      language: "en-IN",
    });
    expect(await db.select().from(todos)).toEqual(before);
    expect(await coins(phone)).toEqual([]);
  });

  test("the same question is only paid for once, and each reason and language has its own answer", async () => {
    const phone = await signIn();
    const id = await add(phone);
    await db.delete(dailyUsage);
    const first = await (await unstick(phone, id)).json();
    hint = { step: "Something else.", note: "Another one." };
    expect(await (await unstick(phone, id)).json()).toEqual(first);
    expect(stuckOn).toHaveLength(1);
    await unstick(phone, id, "too_big", "hi-IN");
    await unstick(phone, id, "confusing");
    expect(stuckOn.map(({ reason, language }) => `${reason} ${language}`)).toEqual([
      "too_big en-IN",
      "too_big hi-IN",
      "confusing en-IN",
    ]);
    expect(await usedToday()).toEqual([3]);
  });

  test("two taps at the same moment ask AI once", async () => {
    const phone = await signIn();
    const id = await add(phone);
    await db.delete(dailyUsage);
    const [first, second] = await Promise.all([unstick(phone, id), unstick(phone, id)]);
    expect([first.status, second.status]).toEqual([200, 200]);
    expect(await first.json()).toEqual(await second.json());
    expect(stuckOn).toHaveLength(1);
    expect(await usedToday()).toEqual([1]);
  });

  test("it stops at the daily limit, but a saved answer still comes", async () => {
    const phone = await signIn();
    const id = await add(phone);
    await unstick(phone, id);
    await db.delete(dailyUsage);
    await use(phone, "todo");
    expect((await unstick(phone, id)).status).toBe(200);
    expect((await unstick(phone, id, "confusing")).status).toBe(429);
    expect(stuckOn).toHaveLength(1);
  });

  test("a failed answer is not saved, and only counts when it was billed", async () => {
    const phone = await signIn();
    const id = await add(phone);
    await db.delete(dailyUsage);
    hint = new Error("down");
    expect((await unstick(phone, id)).status).toBe(503);
    expect(await usedToday()).toEqual([0]);
    hint = new BilledError("No usable answer");
    expect((await unstick(phone, id)).status).toBe(503);
    expect(await usedToday()).toEqual([1]);
    expect(await db.select().from(todoHints)).toEqual([]);
    hint = { step: "Clear one chair.", note: "Easy." };
    expect((await unstick(phone, id)).status).toBe(200);
  });

  test("a to-do that is deleted while AI writes is gone", async () => {
    const phone = await signIn();
    const id = await add(phone);
    const waiting = unstick(phone, id);
    while (stuckOn.length === 0) {
      await Bun.sleep(1);
    }
    await api()[":id"].$delete({ param: { id } }, phone);
    expect((await waiting).status).toBe(404);
  });

  test("only the owner gets help, and only with a saved to-do that is not done", async () => {
    const [owner, other] = [await signIn(), await signIn("someone_else")];
    const done = await add(owner);
    await prove(owner, done);
    const open = await add(owner);
    await unstick(owner, open);
    const { id: unsaved } = await draft(owner);
    for (const ask of [unstick, shrink]) {
      const foreign = await ask(other, open);
      expect(foreign.status).toBe(404);
      const early = await ask(owner, unsaved);
      expect(early.status).toBe(409);
      expect(await early.json()).toEqual({ error: "not_saved" });
      const late = await ask(owner, done);
      expect(late.status).toBe(409);
      expect(await late.json()).toEqual({ error: "already_done" });
    }
    expect(stuckOn).toHaveLength(1);
    expect(await proofOf(owner, open)).toBe("Clean the room and take a photo of the tidy space.");
  });

  test("shrinking changes only what the photo shows, and a late to-do stays late", async () => {
    const phone = await signIn();
    const id = await add(phone);
    now = new Date("2026-12-27T06:00:00Z");
    expect((await shrink(phone, id)).status).toBe(409);
    await unstick(phone, id);
    const [before] = await db.select().from(todos);
    expect(await (await shrink(phone, id)).json()).toEqual({ proof: "Clear one chair and photograph it." });
    const [after] = await db.select().from(todos);
    expect(String(after?.proof)).toBe("Clear one chair and photograph it.");
    const others = (todo: typeof before) => ({ ...todo, proof: "" });
    expect(others(after)).toEqual(others(before));
    expect(await coins(phone)).toEqual([]);
    expect(await (await prove(phone, id)).json()).toEqual({ done: true, earned: 1 });
    expect(photosChecked).toBe(1);
  });

  test("it gets smaller only once, also in another language", async () => {
    const phone = await signIn();
    const id = await add(phone);
    await unstick(phone, id);
    hint = { step: "एक कपड़ा उठाओ और फोटो लो।", note: "बस इतना।" };
    await unstick(phone, id, "too_big", "hi-IN");
    const answers = await Promise.all([shrink(phone, id), shrink(phone, id, "hi-IN"), shrink(phone, id)]);
    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200]);
    const proof = await proofOf(phone, id);
    for (const answered of answers) {
      expect(await answered.json()).toEqual({ proof: String(proof) });
    }
    expect(await (await unstick(phone, id)).json()).toMatchObject({ canShrink: false });
  });
});

const pdfOf = async (pages: number) => {
  const pdf = await PDFDocument.create();
  for (let page = 0; page < pages; page += 1) {
    pdf.addPage();
  }
  return new Uint8Array(await pdf.save());
};
const upload = (phone: Phone, body: Uint8Array<ArrayBuffer>) =>
  api().document.$post({ query: { language: "hi-IN" } }, { headers: phone.headers, init: { body } });
const saveAll = (phone: Phone, picked: Array<{ id: string; due: string }>) =>
  api().save.$post({ json: { todos: picked } }, phone);
const readIt = async (phone: Phone, file: Uint8Array<ArrayBuffer> = JPEG) => {
  const response = await upload(phone, file);
  if (response.status !== 200) {
    throw new Error(`not read: ${response.status}`);
  }
  return response.json();
};

describe("a document", () => {
  test("becomes drafts, and only the picked ones are saved", async () => {
    const phone = await signIn();
    await add(phone);
    const { drafts, pagesRead } = await readIt(phone);
    expect(pagesRead).toBeNull();
    expect(read).toEqual([
      {
        text: "1. Read chapter 4. 2. Draw a plant cell.",
        language: "hi-IN",
        today: TODAY,
        others: ["Clean the room"],
      },
    ]);
    expect(drafts).toMatchObject([
      { title: "Read chapter 4", due: TODAY },
      { title: "Draw a plant cell", due: "2026-12-30" },
    ]);
    expect((await list(phone)).todos).toHaveLength(1);

    const picked = drafts.slice(1).map(({ id }) => ({ id, due: "2026-12-29" }));
    expect((await saveAll(phone, picked)).status).toBe(200);
    // A second tap, even after the day has passed.
    now = new Date("2026-12-30T06:00:00Z");
    expect((await saveAll(phone, picked)).status).toBe(200);
    const saved = (await list(phone)).todos.map(({ title, due }) => `${title} ${due}`);
    expect(saved).toEqual([`Clean the room ${TODAY}`, "Draw a plant cell 2026-12-29"]);
    expect(await coins(phone)).toEqual([]);
  });

  test("days outside the allowed ones move to the nearest", async () => {
    const phone = await signIn();
    const todo = { title: "A", proof: "Photograph it.", currency: "mind" } as const;
    found = {
      todos: [
        { ...todo, due: "2026-11-01" },
        { ...todo, due: "2027-06-01" },
      ],
    };
    const { drafts } = await readIt(phone);
    expect(drafts.map(({ due }) => due)).toEqual([TODAY, "2027-01-24"]);
  });

  test("saves all or none, and nothing of someone else", async () => {
    const phone = await signIn();
    const stranger = await signIn("stranger");
    const { drafts } = await readIt(phone);
    const [first, second] = drafts;
    if (!first || !second) {
      throw new Error("no drafts");
    }
    expect((await saveAll(stranger, [{ id: first.id, due: TODAY }])).status).toBe(404);
    const late = [
      { id: first.id, due: TODAY },
      { id: second.id, due: "2026-12-24" },
    ];
    expect((await saveAll(phone, late)).status).toBe(422);
    expect((await list(phone)).todos).toEqual([]);
  });

  test("only the first pages of a long PDF are read", async () => {
    const phone = await signIn();
    expect((await readIt(phone, await pdfOf(DOCUMENT_PAGES))).pagesRead).toBeNull();
    expect((await readIt(phone, await pdfOf(DOCUMENT_PAGES + 5))).pagesRead).toBe(DOCUMENT_PAGES);
    const pages = await Promise.all(
      sent.map(async ({ file }) => (await PDFDocument.load(file)).getPageCount()),
    );
    expect(pages).toEqual([DOCUMENT_PAGES, DOCUMENT_PAGES]);
  });

  test("a file that is no document costs nothing", async () => {
    const phone = await signIn();
    const fake = new TextEncoder().encode("%PDF-1.7 but nothing else");
    const word = new Uint8Array([0x50, 0x4b, 3, 4]);
    expect(await (await upload(phone, fake)).json()).toEqual({ error: "unreadable" });
    expect(await (await upload(phone, word)).json()).toEqual({ error: "not_a_document" });
    const large = { method: "POST", headers: phone.headers, body: new Uint8Array(DOCUMENT_BYTES + 1) };
    expect((await app.request("/todos/document", large)).status).toBe(413);
    expect(sent).toEqual([]);
    expect(await db.select().from(dailyUsage)).toEqual([]);
  });

  test("an empty page, no tasks, a broken AI and the daily limit are all told apart", async () => {
    const phone = await signIn();
    text = "";
    expect(await (await upload(phone, JPEG)).json()).toEqual({ error: "unreadable" });
    text = "A poem.";
    found = { refusal: "There is nothing to do in this." };
    const refused = await upload(phone, JPEG);
    expect(refused.status).toBe(422);
    expect(await refused.json()).toEqual({ error: "refused", reason: "There is nothing to do in this." });
    found = new Error("down");
    expect((await upload(phone, JPEG)).status).toBe(503);
    await db.update(dailyUsage).set({ used: DAILY_LIMITS.document });
    expect((await upload(phone, JPEG)).status).toBe(429);
  });

  test("one bad to-do from the AI does not lose the others", () => {
    const good = { title: "Read", proof: "Photograph your notes.", currency: "mind", due: "" };
    expect(readTodos({ refusal: "", todos: [{ ...good, currency: "charisma" }, good] })).toEqual({
      todos: [{ title: "Read", proof: "Photograph your notes.", currency: "mind", due: null }],
    });
    expect(() => readTodos({ refusal: "", todos: [] })).toThrow();
  });
});
