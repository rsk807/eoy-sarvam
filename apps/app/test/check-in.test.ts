import { expect, test } from "bun:test";

import { addCatch, isCheckInDue, triesThatDay } from "@/check-in";

const MINUTE = 60_000;
const at = (time: string, day = "2026-12-26") => Date.parse(`${day}T${time}:00+05:30`);
const triesAt = (...times: Array<number>) =>
  times.map((time) => ({ app: "com.instagram.android", at: time }));

test("the first try of a day is never asked about", () => {
  expect(isCheckInDue([], undefined)).toBe(false);
  expect(isCheckInDue(triesAt(at("10:00")), undefined)).toBe(false);
  const lastNight = triesAt(at("23:50"), at("23:55"), at("23:58"));
  expect(isCheckInDue([...lastNight, ...triesAt(at("00:02", "2026-12-27"))], undefined)).toBe(false);
});

test("a second try is asked about only when it comes within 15 minutes", () => {
  expect(isCheckInDue(triesAt(at("10:00"), at("10:15")), undefined)).toBe(true);
  expect(isCheckInDue(triesAt(at("10:00"), at("10:16")), undefined)).toBe(false);
});

test("from the third try of a day on, the time between them does not matter", () => {
  expect(isCheckInDue(triesAt(at("10:00"), at("13:00"), at("18:00")), undefined)).toBe(true);
});

test("an answer keeps the question away for 15 minutes", () => {
  const tries = triesAt(at("10:00"), at("13:00"), at("18:00"));
  expect(isCheckInDue(tries, at("18:01"))).toBe(false);
  expect(isCheckInDue(tries, at("17:46"))).toBe(false);
  expect(isCheckInDue(tries, at("17:45"))).toBe(true);
});

test("an answer from a clock that was ahead does not keep it away for long", () => {
  expect(isCheckInDue(triesAt(at("10:00"), at("10:05")), at("22:00"))).toBe(true);
});

test("the tries are those of the newest one's day", () => {
  expect(triesThatDay([])).toBe(0);
  expect(triesThatDay(triesAt(at("23:00", "2026-12-25"), at("10:00"), at("12:00")))).toBe(2);
});

test("a caught habit counts once for each try, and starts over the next day", () => {
  const first = addCatch(undefined, at("10:00"));
  expect(first).toEqual({ day: "2026-12-26", count: 1, tryAt: at("10:00") });
  expect(addCatch(first, at("10:00"))).toBe(first);
  const second = addCatch(first, at("10:00") + MINUTE);
  expect(second.count).toBe(2);
  expect(addCatch(second, at("09:00", "2026-12-27"))).toMatchObject({ day: "2026-12-27", count: 1 });
});
