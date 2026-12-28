import { describe, expect, test } from "bun:test";

import {
  CHAPTERS,
  GAP,
  LAST_STEP,
  STEPS,
  afterChapter,
  firstStepOf,
  placeCat,
  scrollFor,
  stepAt,
} from "@/tour-steps";
import type { Place } from "@/tour-steps";

const CAT = { width: 112, height: 111 };

describe("the way through the tour", () => {
  test("visits every stop once, chapter after chapter", () => {
    const stops = STEPS.map(({ stop }) => stop);
    expect(new Set(stops).size).toBe(stops.length);
    expect([...new Set(STEPS.map(({ chapter }) => chapter))]).toEqual(CHAPTERS.map(({ id }) => id));
    expect(stepAt(LAST_STEP).stop).toBe("done");
  });

  test("starts a chapter at its first stop", () => {
    for (const { id } of CHAPTERS) {
      expect(stepAt(firstStepOf(id))).toMatchObject({ chapter: id, place: 1 });
    }
  });

  test("skips to the next chapter from anywhere in this one, and from the last one to the goodbye", () => {
    expect(afterChapter(firstStepOf("home"))).toBe(firstStepOf("earn"));
    expect(afterChapter(firstStepOf("tasks") - 1)).toBe(firstStepOf("tasks"));
    expect(afterChapter(firstStepOf("profile"))).toBe(LAST_STEP);
  });

  test("has no step outside the tour", () => {
    expect(() => stepAt(LAST_STEP + 1)).toThrow();
  });
});

const ROOMS = [
  { name: "a small phone", width: 360, height: 470, top: 24 },
  { name: "a tall phone", width: 412, height: 790, top: 40 },
];

describe.each(ROOMS)("the cat on $name", (room) => {
  const middle: Place = { x: 40, y: room.height / 2, width: 100, height: 60 };

  test("never leaves the screen, and neither does its bubble", () => {
    for (const bubble of [80, 180, 260]) {
      for (let y = -400; y < room.height + 800; y += 37) {
        for (const x of [-20, 0, 150, room.width - 30]) {
          const cat = placeCat({ x, y, width: 60, height: 90 }, room, CAT, bubble);
          expect(cat.x).toBeGreaterThanOrEqual(0);
          expect(cat.x + CAT.width).toBeLessThanOrEqual(room.width);
          expect(cat.y - GAP - bubble).toBeGreaterThanOrEqual(room.top);
          expect(cat.y).toBeLessThan(room.height);
        }
      }
    }
  });

  test("sits on a target with room above it", () => {
    const low = { ...middle, y: room.height - 100 };
    expect(placeCat(low, room, CAT, 90).y).toBe(low.y - CAT.height + 2);
  });

  test("stands under a target at the top, with the bubble between them", () => {
    const high = { ...middle, y: room.top + 4 };
    expect(placeCat(high, room, CAT, 90).y - GAP - 90).toBe(high.y + high.height + GAP);
  });

  test("scrolls only when the target or the cat would not fit", () => {
    expect(scrollFor({ ...middle, y: room.top + 4 }, room, CAT, 90)).toBe(0);
    const far = { ...middle, y: 1500 };
    const y = far.y - scrollFor(far, room, CAT, 90);
    expect(y).toBeGreaterThanOrEqual(room.top);
    expect(y + far.height).toBeLessThanOrEqual(room.height);
    expect(scrollFor({ ...middle, y: -300 }, room, CAT, 90)).toBeLessThan(0);
  });
});
