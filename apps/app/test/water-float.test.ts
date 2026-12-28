import { expect, test } from "bun:test";

import {
  CAT_LIFT,
  MAX_BUBBLES,
  MAX_DROPS,
  MAX_RIPPLES,
  NO_DIGIT,
  cardPlace,
  createWater,
  digitsOf,
  levelFor,
  poke,
  pour,
  screenPlace,
  step,
  surfaceAt,
} from "@/water-float";
import type { Water } from "@/water-float";

const SCREEN = screenPlace(800);
const glasses = (count: number) => ({ glasses: count, filled: count / 8 });
const run = (water: Water, seconds: number, check?: () => void) => {
  for (let frame = 0; frame < seconds * 60; frame += 1) {
    step(water, 1 / 60);
    check?.();
  }
};

test("less than ten glasses have no tens", () => {
  expect(digitsOf(0)).toEqual([NO_DIGIT, 0]);
  expect(digitsOf(8.7)).toEqual([NO_DIGIT, 9]);
  expect(digitsOf(10)).toEqual([1, 0]);
  expect(digitsOf(24)).toEqual([2, 4]);
  expect(digitsOf(120)).toEqual([9, 9]);
});

test("the tenth glass makes room for a second digit, and the cat never covers them", () => {
  const water = createWater(glasses(9), SCREEN);
  water.next = glasses(10);
  run(water, 5);
  const [tens, ones] = water.digits;
  expect(digitsOf(water.shown)).toEqual([1, 0]);
  expect((ones?.x ?? 0) - (tens?.x ?? 0)).toBeGreaterThan(110);
  expect(water.cat.x - (ones?.x ?? 0)).toBeGreaterThan(100);
  expect(Math.abs((tens?.y ?? 0) - water.level)).toBeLessThan(15);
});

test("the water rises with each glass and stops at the goal", () => {
  const levels = [0, 4, 8, 12].map((count) => levelFor(count / 8, SCREEN));
  expect(levels[1]).toBeLessThan(levels[0] ?? 0);
  expect(levels[2]).toBeLessThan(levels[1] ?? 0);
  expect(levels[3]).toBe(levels[2] ?? 0);
});

test("a short screen never puts the goal below the start", () => {
  expect(levelFor(1, screenPlace(450))).toBeLessThanOrEqual(levelFor(0, screenPlace(450)));
});

test("the water waits for the drop to land, and then shows the new glass", () => {
  const water = createWater(glasses(3), SCREEN);
  pour(water);
  water.next = glasses(4);
  run(water, 0.3);
  expect(digitsOf(water.shown)).toEqual([NO_DIGIT, 3]);
  run(water, 4);
  expect(digitsOf(water.shown)).toEqual([NO_DIGIT, 4]);
  expect(Math.abs(water.level - levelFor(0.5, SCREEN))).toBeLessThan(1);
});

test("a glass that is counted after the drop has landed still raises the water", () => {
  const water = createWater(glasses(3), SCREEN);
  pour(water);
  run(water, 2);
  expect(digitsOf(water.shown)).toEqual([NO_DIGIT, 3]);
  water.next = glasses(4);
  run(water, 3);
  expect(digitsOf(water.shown)).toEqual([NO_DIGIT, 4]);
});

test("a poked cat leaves the water and comes back to it", () => {
  const water = createWater(glasses(3), SCREEN);
  run(water, 1);
  poke(water, water.cat.x, water.cat.y - CAT_LIFT);
  let highest = 0;
  run(water, 1, () => {
    highest = Math.max(highest, surfaceAt(water, water.cat.x) - water.cat.y);
  });
  expect(highest).toBeGreaterThan(30);
  run(water, 4);
  expect(Math.abs(water.cat.y - surfaceAt(water, water.cat.x))).toBeLessThan(8);
});

test("the card grows into the screen, and the number comes up from under water", () => {
  const card = cardPlace({ width: 154, height: 126 }, true);
  const water = createWater(glasses(6), card);
  const under = () => (water.digits[1]?.y ?? 0) - water.level;
  run(water, 1);
  expect(under()).toBeGreaterThan(200);
  water.place = SCREEN;
  run(water, 3);
  expect(Math.abs(under())).toBeLessThan(15);
  expect(water.lift).toBeCloseTo(0);
  expect(water.murk).toBeCloseTo(SCREEN.murk);
  expect(Math.abs(water.level - levelFor(6 / 8, SCREEN))).toBeLessThan(1);
  water.place = card;
  run(water, 3);
  expect(under()).toBeGreaterThan(200);
  expect(Math.abs(water.cat.x - (card.catAt ?? 0))).toBeLessThan(9);
});

test("nothing outgrows the shader, however fast someone taps", () => {
  const water = createWater(glasses(7), SCREEN);
  water.next = glasses(8);
  run(water, 6, () => {
    pour(water);
    poke(water, 121, water.level);
    poke(water, water.cat.x, water.cat.y - CAT_LIFT);
    expect(water.ripples.length).toBeLessThanOrEqual(MAX_RIPPLES);
    expect(water.drops.length).toBeLessThanOrEqual(MAX_DROPS);
    expect(water.bubbles.length).toBeLessThanOrEqual(MAX_BUBBLES);
    expect(Number.isFinite(water.cat.y + water.level + (water.digits[0]?.y ?? 0))).toBe(true);
  });
});
