import { beforeEach, expect, setSystemTime, test } from "bun:test";

import { isBedtime, phaseAt, useBreathing } from "@/breath";

const NOON = new Date(2026, 11, 26, 12).getTime();
const NIGHT = new Date(2026, 11, 26, 23, 48).getTime();

const bedtimeAt = (hours: number, minutes: number) => isBedtime(new Date(2026, 11, 26, hours, minutes));
const goTo = (at: number) => setSystemTime(new Date(at));
/** Whether a try at this moment has to breathe. */
const tryAt = (at: number, bedtimeMode = true) => {
  goTo(at);
  const { meet, begin } = useBreathing.getState();
  meet(at);
  if (!useBreathing.getState().waiting) {
    return false;
  }
  begin(bedtimeMode);
  return true;
};
const phase = (at: number) => {
  const { breath } = useBreathing.getState();
  return breath && phaseAt(breath, at);
};

beforeEach(() => useBreathing.setState(useBreathing.getInitialState()));

test("bedtime is from 11 pm to 7 am on the phone's clock", () => {
  const found = [bedtimeAt(22, 59), bedtimeAt(23, 0), bedtimeAt(0, 0), bedtimeAt(6, 59), bedtimeAt(7, 0)];
  expect(found).toEqual([false, true, true, true, false]);
});

test("one breath goes in for 4 seconds and out for 4", () => {
  expect(tryAt(NOON)).toBe(true);
  expect([0, 3999, 4000, 7999, 8000].map((ms) => phase(NOON + ms))).toEqual([0, 0, 1, 1, undefined]);
});

test("at bedtime there are two, unless that is turned off", () => {
  tryAt(NIGHT);
  expect([8000, 15_999, 16_000].map((ms) => phase(NIGHT + ms))).toEqual([2, 3, undefined]);
  tryAt(NIGHT + 60_000, false);
  expect(phase(NIGHT + 68_000)).toBeUndefined();
});

test("a new try within 30 seconds after a breath does not wait", () => {
  tryAt(NOON);
  expect(tryAt(NOON + 37_999)).toBe(false);
  expect(tryAt(NOON + 38_000)).toBe(true);
});

test("leaving and trying again does not start the breath over", () => {
  tryAt(NOON);
  expect(tryAt(NOON + 5000)).toBe(false);
  expect(phase(NOON + 5000)).toBe(1);
});

test("a breath is over when the clock is moved back, and the next try has its own", () => {
  tryAt(NIGHT);
  goTo(NOON);
  useBreathing.getState().look();
  expect(phase(useBreathing.getState().now)).toBeUndefined();
  useBreathing.setState({ seen: 0 });
  useBreathing.getState().meet(NIGHT);
  expect(useBreathing.getState().waiting).toBe(false);
  expect(tryAt(NOON + 1000)).toBe(true);
  expect(phase(NOON + 1000)).toBe(0);
});

test("an old try starts nothing, and the same one starts only one breath", () => {
  goTo(NOON);
  useBreathing.getState().meet(NOON - 60_000);
  expect(useBreathing.getState().waiting).toBe(false);
  tryAt(NOON);
  expect(tryAt(NOON)).toBe(false);
  goTo(NOON + 50_000);
  useBreathing.getState().meet(NOON);
  expect(useBreathing.getState().waiting).toBe(false);
});

test("a try behind the splash or the lock waits for as long as they take", () => {
  goTo(NOON);
  useBreathing.getState().meet(NOON);
  goTo(NOON + 90_000);
  expect(useBreathing.getState().waiting).toBe(true);
  useBreathing.getState().begin(true);
  expect(phase(NOON + 90_000)).toBe(0);
});
