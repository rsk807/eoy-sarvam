import { expect, test } from "bun:test";

import {
  CAT_LIFT,
  CAT_MARGIN,
  MAX_BUBBLES,
  MAX_DROPS,
  MAX_RIPPLES,
  NO_DIGIT,
  TOP_SAFE,
  WIDTH,
  cardPlace,
  createWater,
  digitsOf,
  drag,
  grab,
  levelFor,
  poke,
  pour,
  release,
  screenPlace,
  step,
  surfaceAt,
} from "@/water-float";
import type { Water } from "@/water-float";
import { paint, pictureOf } from "@/water-picture";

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

const depthOf = (water: Water) => water.cat.y - surfaceAt(water, water.cat.x);
const hold = (water: Water) => grab(water, water.cat.x, water.cat.y - CAT_LIFT);
/** Moves the finger that holds the cat by this much, evenly over this time. */
const pull = (water: Water, x: number, y: number, seconds: number, check?: () => void) => {
  const from = { x: water.cat.toX - water.cat.gripX, y: water.cat.toY - water.cat.gripY };
  const frames = Math.round(seconds * 60);
  for (let frame = 1; frame <= frames; frame += 1) {
    drag(water, from.x + (x * frame) / frames, from.y + (y * frame) / frames);
    step(water, 1 / 60);
    check?.();
  }
};
const isHome = (water: Water) => {
  expect(water.cat.mode).toBe("floating");
  expect(Math.abs(water.cat.x - water.cat.home)).toBeLessThanOrEqual(8.01);
  expect(Math.abs(depthOf(water))).toBeLessThan(8);
};
const calm = (count = 3) => {
  const water = createWater(glasses(count), SCREEN);
  run(water, 1);
  return water;
};

test("only a finger on the cat gets hold of it, and never on the card", () => {
  const water = calm();
  expect(grab(water, 60, water.level + 200)).toBe(false);
  expect(drag(water, 60, water.level)).toBe(false);
  expect(hold(water)).toBe(true);
  expect(hold(createWater(glasses(3), cardPlace({ width: 154, height: 126 }, true)))).toBe(false);
});

/** How high this many quick taps send the cat. */
const highest = (taps: number) => {
  const water = calm();
  let height = 0;
  for (let i = 0; i < taps; i += 1) {
    poke(water, water.cat.x, water.cat.y - CAT_LIFT);
    run(water, 0.15);
  }
  run(water, 2, () => {
    height = Math.max(height, -depthOf(water));
  });
  run(water, 6);
  isHome(water);
  return height;
};

test("a second tap right away sends the cat higher than one tap", () => {
  expect(highest(2)).toBeGreaterThan(highest(1) + 40);
});

test("the cat follows the finger along the water, and paddles home after a gentle release", () => {
  const water = calm();
  hold(water);
  pull(water, -140, 0, 1.2);
  run(water, 0.4);
  expect(water.cat.x).toBeCloseTo(101, 0);
  expect(water.ripples.length).toBeGreaterThan(0);
  release(water);
  expect(water.cat.mode).toBe("swimming");
  run(water, 0.5);
  expect(water.cat.face).toBeGreaterThan(0.9);
  run(water, 6);
  isHome(water);
});

test("it faces the way it swims", () => {
  const water = calm();
  hold(water);
  pull(water, 70, 0, 1);
  run(water, 0.4);
  release(water);
  run(water, 0.4);
  expect(water.cat.face).toBeLessThan(-0.8);
  run(water, 6);
  expect(water.cat.face).toBeGreaterThan(0.9);
});

test.each([0, 3, 8, 12])("with %i glasses it goes under water but not through the floor", (count) => {
  const water = calm(count);
  hold(water);
  let deepest = 0;
  pull(water, 0, 900, 0.8, () => {
    deepest = Math.max(deepest, water.cat.y);
  });
  expect(depthOf(water)).toBeGreaterThan(80);
  expect(deepest).toBeLessThanOrEqual(SCREEN.height - 60);
  release(water);
  run(water, 7);
  isHome(water);
});

test("held under water it takes a straw every other time, and the straw reaches the air", () => {
  const water = calm();
  const picture = pictureOf(water);
  const straws = [1, 2, 3].map(() => {
    hold(water);
    pull(water, 0, 220, 0.4);
    run(water, 2);
    const { straw } = paint(picture, water);
    const top = (straw[1] ?? 0) - surfaceAt(water, straw[0] ?? 0);
    const shows = (straw[3] ?? 0) > 0.9;
    expect(shows ? top < -10 : (straw[3] ?? 0) === 0).toBe(true);
    release(water);
    run(water, 7);
    expect(paint(picture, water).straw[3]).toBe(0);
    return shows;
  });
  expect(straws).toEqual([true, false, true]);
});

test("the straw stays below the title when the tank is full", () => {
  const water = calm(8);
  hold(water);
  pull(water, 0, 300, 0.4);
  run(water, 2);
  const { straw } = pictureOf(water);
  expect(straw[3]).toBeGreaterThan(0.9);
  expect(straw[1]).toBeGreaterThan(200);
});

test("it gets away by itself after a while, and the finger does not get it back", () => {
  const water = calm();
  hold(water);
  pull(water, 0, 220, 0.4);
  run(water, 3);
  expect(water.cat.mode).toBe("held");
  run(water, 2);
  expect(water.cat.mode).not.toBe("held");
  expect(drag(water, 50, 700)).toBe(false);
  run(water, 6);
  isHome(water);
});

/** How fast it comes up after this long under water. */
const rise = (seconds: number) => {
  const water = calm();
  hold(water);
  pull(water, 0, 220, 0.3);
  run(water, seconds);
  release(water);
  let fastest = 0;
  run(water, 3, () => {
    fastest = Math.max(fastest, -water.cat.vy);
  });
  run(water, 5);
  isHome(water);
  return fastest;
};

test("a short dunk pops out of the water, and a long one swims up slowly", () => {
  expect(rise(0.1)).toBeGreaterThan(rise(2) + 150);
});

test("a flick throws it, it bounces off the sides, and it swims home", () => {
  const water = calm();
  hold(water);
  pull(water, 60, -160, 0.15);
  release(water);
  expect(water.cat.mode).toBe("thrown");
  let bounced = false;
  let last = water.cat.vx;
  run(water, 3, () => {
    bounced ||= last > 0 && water.cat.vx < 0 && water.cat.mode === "thrown";
    last = water.cat.vx;
    expect(water.cat.x).toBeGreaterThanOrEqual(CAT_MARGIN);
    expect(water.cat.x).toBeLessThanOrEqual(WIDTH - CAT_MARGIN);
    expect(water.cat.y).toBeGreaterThanOrEqual(TOP_SAFE);
  });
  expect(bounced).toBe(true);
  run(water, 6);
  isHome(water);
});

test("a flat and fast flick skips over the water", () => {
  const water = calm();
  hold(water);
  pull(water, -110, -6, 0.13);
  release(water);
  const skips = water.cat.skips;
  expect(skips).toBe(2);
  run(water, 2);
  expect(water.cat.skips).toBeLessThan(skips);
  run(water, 7);
  isHome(water);
});

test("a finger that Android takes away drops the cat without a throw", () => {
  const water = calm();
  hold(water);
  pull(water, -100, -150, 0.12);
  release(water, true);
  expect(water.cat.vx).toBe(0);
  run(water, 8);
  isHome(water);
});

test("the tenth glass can arrive while the cat is held", () => {
  const water = calm(9);
  hold(water);
  pull(water, -60, -80, 0.3);
  pour(water);
  water.next = glasses(10);
  run(water, 3);
  expect(water.cat.mode).toBe("held");
  expect(digitsOf(water.shown)).toEqual([1, 0]);
  release(water);
  run(water, 9);
  isHome(water);
  expect(water.cat.home).toBeCloseTo(292, 0);
});

test.each(["held", "thrown", "swimming"])("the screen can close on a cat that is %s", (mode) => {
  const water = calm();
  hold(water);
  pull(water, -120, mode === "swimming" ? 200 : -150, 0.2);
  if (mode !== "held") {
    release(water);
  }
  expect(water.cat.mode).toBe(mode as Water["cat"]["mode"]);
  const card = cardPlace({ width: 154, height: 126 }, true);
  water.place = card;
  const untouched = calm();
  untouched.place = card;
  let { x } = water.cat;
  let jump = 0;
  // As long as the screen takes to close.
  run(untouched, 0.42);
  run(water, 0.42, () => {
    jump = Math.max(jump, Math.abs(water.cat.x - x));
    ({ x } = water.cat);
  });
  expect(jump).toBeLessThan(45);
  expect(water.cat.mode).toBe("floating");
  expect(Math.abs(water.cat.x - untouched.cat.x)).toBeLessThan(25);
  expect(Math.abs(water.cat.y - untouched.cat.y)).toBeLessThan(60);
  expect(pictureOf(water).straw[3]).toBe(0);
  run(water, 3);
  isHome(water);
});

test.each([1 / 120, 1 / 60, 0.033])("wild fingers never break it, with steps of %d seconds", (dt) => {
  const water = createWater(glasses(8), SCREEN);
  const picture = pictureOf(water);
  const { ripples, drops, bubbles } = picture;
  for (let frame = 0; frame < 4000; frame += 1) {
    if (frame % 23 === 0) {
      hold(water);
    }
    drag(water, frame % 7 === 0 ? Number.NaN : (Math.random() - 0.5) * 1e6, (Math.random() - 0.5) * 1e6);
    if (frame % 31 === 0) {
      release(water, frame % 2 === 0);
      poke(water, water.cat.x, water.cat.y - CAT_LIFT);
    }
    if (frame % 90 === 0) {
      pour(water);
    }
    step(water, dt);
    paint(picture, water);
    const all = Object.values(picture).flat();
    if (!all.every((value) => Number.isFinite(value))) {
      throw new Error(`Not a number in frame ${frame}`);
    }
    expect(water.cat.x).toBeGreaterThanOrEqual(CAT_MARGIN);
    expect(water.cat.x).toBeLessThanOrEqual(WIDTH - CAT_MARGIN);
    expect(water.cat.y).toBeGreaterThanOrEqual(TOP_SAFE);
    expect(water.cat.y).toBeLessThan(SCREEN.height);
  }
  expect([picture.ripples, picture.drops, picture.bubbles]).toEqual([ripples, drops, bubbles]);
  expect([ripples.length, drops.length, bubbles.length]).toEqual([
    MAX_RIPPLES * 3,
    MAX_DROPS * 4,
    MAX_BUBBLES * 3,
  ]);
  release(water);
  run(water, 9);
  isHome(water);
});
