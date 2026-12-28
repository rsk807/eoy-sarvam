import { expect, test } from "bun:test";

import { boundsOf, cardOf } from "@/week-numbers";
import type { Week } from "@/week-numbers";

const week: Week = {
  from: "2026-12-21",
  to: "2026-12-27",
  days: [2, 0, 5, 0, 5, 1, 1],
  minutes: 85,
  streak: 12,
  topCoin: "mind",
};
const oneDay = { ...week, days: [0, 0, 4, 0, 0, 0, 0], streak: 1 };

test("the week goes from Monday to Sunday at midnight in India", () => {
  expect(boundsOf(week).map((at) => new Date(at).toISOString())).toEqual([
    "2026-12-20T18:30:00.000Z",
    "2026-12-27T18:29:59.999Z",
  ]);
});

test("five tries are a joke, and four are not", () => {
  expect(cardOf(week, 5)).toMatchObject({ joke: { kind: "tries", value: 5 }, minutes: 85, streak: 12 });
  expect(cardOf(week, 4).joke).toEqual({ kind: "minutes", value: 85 });
  expect(cardOf(oneDay, 5).joke.kind).toBe("tries");
});

test("the big number is not repeated below", () => {
  expect(cardOf(week, 0)).toMatchObject({ joke: { kind: "minutes" }, minutes: 0, streak: 12, active: 0 });
});

test("without tries or minutes the joke is about the coins", () => {
  expect(cardOf({ ...week, minutes: 0 }, 0).joke).toEqual({ kind: "coins", value: 14 });
});

test("one active day is a flat week, and shows that day instead of the streak", () => {
  expect(cardOf(oneDay, 4)).toEqual({
    joke: { kind: "flat" },
    minutes: 85,
    streak: 0,
    active: 1,
    topCoin: "mind",
    best: 2,
  });
});

test("the first of the best days gets the flag, and no coins means no flag", () => {
  expect(cardOf(week, 0).best).toBe(2);
  const empty = { ...week, days: [0, 0, 0, 0, 0, 0, 0], minutes: 0, streak: 0, topCoin: null };
  expect(cardOf(empty, 0)).toMatchObject({ joke: { kind: "flat" }, active: 0, topCoin: null });
  expect(cardOf(empty, 0).best).toBeUndefined();
});
