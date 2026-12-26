import { beforeEach, expect, mock, setSystemTime, test } from "bun:test";
import type { PendingIntercept } from "expo-app-blocker";

const saved = new Map<string, string | number>();
let blocks: Array<PendingIntercept> = [];

await mock.module("react-native-mmkv", () => ({
  createMMKV: () => ({
    getString: (key: string) => saved.get(key),
    getNumber: (key: string) => saved.get(key),
    getBoolean: () => undefined,
    set: (key: string, value: string | number) => saved.set(key, value),
    remove: (key: string) => saved.delete(key),
  }),
}));
await mock.module("expo-localization", () => ({ getLocales: () => [] }));
await mock.module("expo-app-blocker", () => ({
  drainPendingIntercepts: () => blocks.splice(0),
}));
const { countTriesBetween, triesOn, useTries } = await import("@/tries");

const INSTAGRAM = "com.instagram.android";
const NOON = Date.parse("2026-12-26T12:00:00+05:30");
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const goTo = (at: number) => setSystemTime(new Date(at));
/** The blocker saves a block, and then our app comes to the front. */
const block = (at: number, appName = "Instagram") => {
  blocks.push({ appName, interceptedAt: at });
  goTo(at);
  useTries.getState().read();
};
const times = () => useTries.getState().tries.map(({ at }) => at);

beforeEach(() => {
  goTo(NOON);
  blocks = [];
  useTries.getState().reset();
  saved.clear();
});

test("saves each try once, under its package name", () => {
  block(NOON);
  useTries.getState().read();
  block(NOON + MINUTE, "Some app");
  expect(useTries.getState().tries).toEqual([
    { app: INSTAGRAM, at: NOON },
    { app: "Some app", at: NOON + MINUTE },
  ]);
  expect(JSON.parse(String(saved.get("tries")))).toEqual(useTries.getState().tries);
});

test("a day starts at midnight in India", () => {
  const midnight = Date.parse("2026-12-27T00:00:00+05:30");
  block(midnight - 1);
  block(midnight, "YouTube");
  block(midnight + MINUTE, "YouTube");
  const { tries } = useTries.getState();
  expect([...triesOn(tries, "2026-12-26")]).toEqual([[INSTAGRAM, 1]]);
  expect([...triesOn(tries, "2026-12-27")]).toEqual([["com.google.android.youtube", 2]]);
});

test("a break that runs out is not a try, and the one after it is", () => {
  block(NOON);
  goTo(NOON + MINUTE);
  useTries.getState().startBreak();
  block(NOON + 6 * MINUTE);
  expect(times()).toEqual([NOON]);
  block(NOON + 7 * MINUTE);
  expect(times()).toEqual([NOON, NOON + 7 * MINUTE]);
});

test("a break that ran out unseen does not count when the next one starts", () => {
  useTries.getState().startBreak();
  blocks.push({ appName: "Instagram", interceptedAt: NOON + 5 * MINUTE });
  goTo(NOON + 6 * MINUTE);
  useTries.getState().startBreak();
  block(NOON + 11 * MINUTE);
  expect(times()).toEqual([]);
});

test("locking early and trying again adds one", () => {
  useTries.getState().startBreak();
  goTo(NOON + MINUTE);
  useTries.getState().endBreak();
  block(NOON + MINUTE + 2999);
  expect(times()).toEqual([]);
  block(NOON + MINUTE + 3000);
  expect(times()).toEqual([NOON + MINUTE + 3000]);
});

test("deletes tries after 21 days, also when there is no new one", () => {
  block(NOON);
  block(NOON + DAY);
  goTo(NOON + 21 * DAY);
  useTries.getState().read();
  expect(times()).toHaveLength(2);
  goTo(NOON + 21 * DAY + 1);
  useTries.getState().read();
  expect(times()).toEqual([NOON + DAY]);
});

test("signing out starts again at 0, but a break that is left still runs out", () => {
  block(NOON);
  useTries.getState().startBreak();
  useTries.getState().reset();
  expect(times()).toEqual([]);
  block(NOON + 5 * MINUTE);
  expect(times()).toEqual([]);
});

test("counts the tries between two times", () => {
  for (const minutes of [0, 1, 2, 3]) {
    block(NOON + minutes * MINUTE);
  }
  expect(countTriesBetween(useTries.getState().tries, NOON + MINUTE, NOON + 2 * MINUTE)).toBe(2);
});
