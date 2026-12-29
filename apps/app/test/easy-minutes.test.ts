import { expect, setSystemTime, test } from "bun:test";

import { secondsLeft, startTimer } from "@/easy-minutes";

const NOON = Date.parse("2026-12-26T12:00:00+05:30");

test("the time left follows the clock and stays within the timer", () => {
  setSystemTime(new Date(NOON));
  const timer = startTimer(3);
  setSystemTime();
  expect(secondsLeft(timer, NOON)).toBe(180);
  expect(secondsLeft(timer, NOON + 60_500)).toBe(120);
  expect(secondsLeft(timer, NOON + 179_999)).toBe(1);
  // The app was closed for longer than the timer.
  expect(secondsLeft(timer, NOON + 600_000)).toBe(0);
  // The clock was moved back.
  expect(secondsLeft(timer, NOON - 600_000)).toBe(180);
});
