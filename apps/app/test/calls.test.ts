import { beforeEach, expect, mock, setSystemTime, test } from "bun:test";

import { dialLink, familyCalls, isLongEnough } from "@/family-calls";

const saved = new Map<string, string>();
const sent: Array<unknown> = [];
let online = true;

await mock.module("react-native-mmkv", () => ({
  createMMKV: () => ({
    getString: (key: string) => saved.get(key),
    getNumber: () => undefined,
    getBoolean: () => undefined,
    set: (key: string, value: string) => saved.set(key, value),
    remove: (key: string) => saved.delete(key),
  }),
}));
await mock.module("expo-localization", () => ({ getLocales: () => [] }));
await mock.module("expo-crypto", () => ({ randomUUID: () => crypto.randomUUID() }));
await mock.module("@/api", () => ({
  api: {
    calls: {
      $post: async (request: unknown) => {
        sent.push(request);
        if (!online) {
          throw new Error("offline");
        }
        return Response.json({ earned: 1, paid: 1, limit: 2 });
      },
    },
  },
}));
const { claimCalls, earnedBy, sendCalls } = await import("@/claims");

const AMMA = { id: "1", name: "Amma", phone: "098200 00012" };
const PAPA = { id: "2", name: "Papa", phone: "+44 20 7946 0958" };
const NOON = Date.parse("2026-12-27T12:00:00+05:30");
const MINUTE = 60_000;

const logged = (phoneNumber: string, at: number, duration = 200, id = "7") => ({
  id,
  phoneNumber,
  timestamp: String(at),
  duration,
});
const find = (...log: Array<ReturnType<typeof logged>>) => familyCalls(log, [AMMA, PAPA], NOON);

beforeEach(() => {
  setSystemTime(new Date(NOON));
  saved.clear();
  sent.length = 0;
  online = true;
});

test("finds the family however the number is written", () => {
  for (const phone of ["+919820000012", "09820000012", "9820000012", "+91 98200 00012"]) {
    expect(find(logged(phone, NOON - 5 * MINUTE)).map(({ person }) => person)).toEqual([AMMA]);
  }
  expect(find(logged("+442079460958", NOON - 5 * MINUTE))[0]?.person).toEqual(PAPA);
});

test("ignores strangers, hidden numbers and calls nobody answered", () => {
  const at = NOON - 5 * MINUTE;
  expect(find(logged("+919820000013", at), logged("", at), logged("-1", at))).toEqual([]);
  expect(find(logged(AMMA.phone, at, 0))).toEqual([]);
});

test("a hidden number is not a contact without a proper number", () => {
  const broken = { id: "3", name: "Didi", phone: "" };
  expect(familyCalls([logged("", NOON - 5 * MINUTE)], [broken], NOON)).toEqual([]);
});

test("a call counts for the day in India on which it ended", () => {
  const midnight = Date.parse("2026-12-27T00:00:00+05:30");
  expect(find(logged(AMMA.phone, midnight - MINUTE, 200))).toHaveLength(1);
  expect(find(logged(AMMA.phone, midnight - 10 * MINUTE, 200))).toEqual([]);
});

test("a call has to last three minutes", () => {
  expect(find(logged(AMMA.phone, NOON - 5 * MINUTE, 179)).map(isLongEnough)).toEqual([false]);
  expect(find(logged(AMMA.phone, NOON - 5 * MINUTE, 180)).map(isLongEnough)).toEqual([true]);
});

test("a call that could not be sent keeps its key and pays once", async () => {
  const calls = find(logged(AMMA.phone, NOON - 5 * MINUTE));
  online = false;
  expect(claimCalls(calls)).toEqual(calls);
  expect(await sendCalls().catch(() => "failed")).toBe("failed");
  expect(earnedBy(calls)).toBeUndefined();

  online = true;
  expect(claimCalls(calls)).toEqual([]);
  expect(await sendCalls()).toBe(1);
  expect(earnedBy(calls)).toBe(1);
  expect(await sendCalls()).toBe(0);
  expect(sent).toHaveLength(2);
  expect(sent[1]).toEqual(sent[0]);
});

test("sends only a random key", async () => {
  claimCalls(find(logged(AMMA.phone, NOON - 5 * MINUTE)));
  await sendCalls();
  expect(sent).toEqual([{ json: { key: expect.stringMatching(/^[\da-f-]{36}$/) } }]);
});

test("forgets a paid call the next day, and keeps one that was not sent", async () => {
  claimCalls(find(logged(AMMA.phone, NOON - 5 * MINUTE, 200, "paid")));
  await sendCalls();
  claimCalls(find(logged(AMMA.phone, NOON - 5 * MINUTE, 200, "waiting")));
  setSystemTime(new Date(NOON + 24 * 60 * MINUTE));
  claimCalls(familyCalls([logged(AMMA.phone, Date.now() - 5 * MINUTE, 200, "new")], [AMMA], Date.now()));
  const left: Array<{ id: string }> = JSON.parse(saved.get("claimed-calls") ?? "[]");
  expect(left.map(({ id }) => id)).toEqual(["waiting", "new"]);
});

test("opens the phone app with the whole number", () => {
  expect(dialLink("098200 00012")).toBe("tel:+919820000012");
  expect(dialLink("1 (2)")).toBe("tel:12");
});
