import { expect, test } from "bun:test";

import { progressOf, streakAt } from "@/progress";
import { WIDGET_COLORS } from "@/widget-colors";

import app from "../app.json";

const COINS = { mind: 12, health: 4, strength: 0, charisma: 7 };
const NOON = Date.parse("2026-12-27T12:00:00+05:30");
const DAY = 24 * 60 * 60_000;

test("the streak lasts through the next day, and ends after a day without a task", () => {
  const saved = progressOf({ streak: 5, activeDays: ["2026-12-27", "2026-12-26"], balances: COINS });
  expect(saved).toEqual({ streak: 5, activeOn: "2026-12-27", coins: COINS });
  expect(streakAt(saved, NOON)).toBe(5);
  expect(streakAt(saved, Date.parse("2026-12-28T23:59:00+05:30"))).toBe(5);
  expect(streakAt(saved, Date.parse("2026-12-29T00:01:00+05:30"))).toBe(0);
  expect(streakAt(saved, NOON + 30 * DAY)).toBe(0);
});

test("nobody has a streak before the first task", () => {
  const saved = progressOf({ streak: 0, activeDays: [], balances: COINS });
  expect(saved.activeOn).toBeNull();
  expect(streakAt(saved, NOON)).toBe(0);
});

test("the widget has the same colours as the app", async () => {
  const css = await Bun.file(`${import.meta.dir}/../src/global.css`).text();
  const [, light = "", dark = ""] = css.split(/@variant (?:light|dark) \{/);
  for (const [colors, theme] of [
    [WIDGET_COLORS.light, light],
    [WIDGET_COLORS.dark, dark],
  ] as const) {
    for (const [name, value] of Object.entries(colors)) {
      expect(theme).toContain(`--color-${name}: ${value};`);
    }
  }
});

test("the widget in the code is the one in the APK", async () => {
  const code = await Bun.file(`${import.meta.dir}/../src/widget.tsx`).text();
  const plugin = app.expo.plugins.find((entry) => entry[0] === "react-native-android-widget");
  const name = /const WIDGET = "(\w+)"/.exec(code)?.[1];
  expect(JSON.stringify(plugin)).toContain(`"name":"${name}"`);
});
