import { expect, test } from "bun:test";

import { stepLiters, suggestLiters, waterGoal } from "@/water-goal";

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

test("litres they chose win over the weight", () => {
  expect(waterGoal(72, 500, 3)).toEqual({ liters: "3.0", glasses: 6 });
  expect(waterGoal(120, 500, 3)).toEqual(waterGoal(72, 500, 3));
});

test("a step changes the goal by 0.1 litres and stays from 1 to 4", () => {
  expect(stepLiters(2.4, 1)).toBe(2.5);
  expect(stepLiters(2.4, -1)).toBe(2.3);
  expect(stepLiters(1, -1)).toBe(1);
  expect(stepLiters(4, 1)).toBe(4);
});

test("a suggestion stays from 1.5 to 4 litres", () => {
  expect([40, 72, 180].map(suggestLiters)).toEqual([1.5, 2.4, 4]);
});

test("the goal is at least one glass", () => {
  expect(waterGoal(72, 1000, 1).glasses).toBe(1);
  expect(waterGoal(72, 3000, 1).glasses).toBe(1);
});
