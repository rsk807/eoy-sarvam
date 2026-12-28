import { expect, test } from "bun:test";

import { shouldAlert } from "@/agent-alert";
import { NIGHT } from "@/reminders";

/** These tests, like the phones, are in India. */
process.env.TZ = "Asia/Kolkata";
const at = (time: string) => Date.parse(`2026-12-26T${time}:00+05:30`);
const alertAt = (time: string, known: Partial<Parameters<typeof shouldAlert>[0]> = {}) =>
  shouldAlert({
    now: at(time),
    endedAt: at(time) - 60_000,
    on: true,
    appOpen: false,
    quiet: NIGHT,
    ...known,
  });

test("comes while another app is open", () => {
  expect(alertAt("15:00")).toBe(true);
});

test("stays away when it is turned off, or our app is open", () => {
  expect(alertAt("15:00", { on: false })).toBe(false);
  expect(alertAt("15:00", { appOpen: true })).toBe(false);
});

test("is dropped once it is more than 5 minutes old", () => {
  expect(alertAt("15:05", { endedAt: at("15:00") })).toBe(true);
  expect(alertAt("15:06", { endedAt: at("15:00") })).toBe(false);
});

test("is dropped in quiet hours, up to the minute they end", () => {
  expect(alertAt("22:59")).toBe(true);
  expect(alertAt("23:00")).toBe(false);
  expect(alertAt("06:59")).toBe(false);
  expect(alertAt("07:00")).toBe(true);
  expect(alertAt("23:00", { quiet: { ...NIGHT, on: false } })).toBe(true);
});
