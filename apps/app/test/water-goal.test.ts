import { expect, test } from "bun:test";

import { waterGoal } from "@/water-goal";

test("the litres stay the same, and only the number of glasses follows the glass", () => {
  expect([200, 250, 300, 500].map((size) => waterGoal(72, size))).toEqual([
    { liters: "2.4", glasses: 12 },
    { liters: "2.4", glasses: 10 },
    { liters: "2.4", glasses: 8 },
    { liters: "2.4", glasses: 5 },
  ]);
});

test("without a glass size it counts glasses of 300 ml", () => {
  expect(waterGoal(90)).toEqual(waterGoal(90, 300));
});

test("without a weight it is 2.4 litres", () => {
  expect(waterGoal(undefined)).toEqual({ liters: "2.4", glasses: 8 });
  expect(waterGoal(undefined, 500).glasses).toBe(5);
});
