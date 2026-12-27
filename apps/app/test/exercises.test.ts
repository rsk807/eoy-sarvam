import { describe, expect, test } from "bun:test";

import { EXERCISES, PLACES, isExercise, photosOf, suggestWorkout } from "@/exercises";

const GOALS = ["Build Muscle", "Lose Fat", "Stay Active"] as const;
const EXPERIENCES = ["Beginner", "Intermediate", "Pro"] as const;
const DAYS = Array.from({ length: 60 }, (_, day) => `day ${day}`);

/** Everything that is suggested over many days. */
const suggested = (choice: Omit<Parameters<typeof suggestWorkout>[0], "seed">) =>
  DAYS.flatMap((seed) => suggestWorkout({ ...choice, seed }));

describe.each(GOALS)("%s", (goal) => {
  test("always gives five different exercises, and other ones on other days", () => {
    for (const experience of EXPERIENCES) {
      for (const place of PLACES) {
        for (const seed of DAYS) {
          expect(new Set(suggestWorkout({ goal, experience, place, seed })).size).toBe(5);
        }
        expect(new Set(suggested({ goal, experience, place })).size).toBeGreaterThan(5);
      }
    }
  });

  test("needs no equipment at home", () => {
    const ids = suggested({ goal, experience: "Pro", place: "home" });
    expect(ids.filter((id) => !EXERCISES[id].bodyOnly)).toEqual([]);
  });

  test("is not too hard", () => {
    const levels = EXPERIENCES.map(
      (experience) =>
        new Set<string>(suggested({ goal, experience, place: "gym" }).map((id) => EXERCISES[id].level)),
    );
    expect([...(levels[0] ?? [])]).toEqual(["beginner"]);
    expect(levels[1]?.has("expert")).toBe(false);
  });
});

/** The categories of one suggestion. */
const kinds = (goal: (typeof GOALS)[number]) =>
  suggestWorkout({ goal, experience: "Pro", place: "gym", seed: "today" }).map(
    (id): string => EXERCISES[id].category,
  );

test("the goal decides what kind of exercises there are", () => {
  expect(kinds("Build Muscle").filter((kind) => kind === "strength")).toHaveLength(4);
  expect(kinds("Lose Fat").filter((kind) => kind === "cardio")).toHaveLength(2);
  expect(kinds("Stay Active").filter((kind) => kind === "stretching")).toHaveLength(3);
});

test("nobody gets more than two jumping exercises", () => {
  for (const goal of GOALS) {
    for (const experience of EXPERIENCES) {
      for (const place of PLACES) {
        for (const seed of DAYS) {
          const ids = suggestWorkout({ goal, experience, place, seed });
          expect(ids.filter((id) => EXERCISES[id].category === "plyometrics").length).toBeLessThan(3);
        }
      }
    }
  }
});

test("a beginner who wants to lose fat at home gets three calm body-weight exercises", () => {
  for (const seed of DAYS) {
    const ids = suggestWorkout({ goal: "Lose Fat", experience: "Beginner", place: "home", seed });
    expect(ids.filter((id) => EXERCISES[id].category === "strength")).toHaveLength(3);
  }
});

test("the same day and place give the same exercises", () => {
  const choice = { goal: "Lose Fat", experience: "Pro", place: "gym", seed: "2026-12-27 0" } as const;
  expect(suggestWorkout(choice)).toEqual(suggestWorkout(choice));
});

test("every exercise has its own two photos", () => {
  const ids = Object.keys(EXERCISES).filter(isExercise);
  const photos = ids.flatMap(photosOf);
  expect(new Set(photos).size).toBe(ids.length * 2);
  expect(photos.filter((url) => !/^https:\/\/[\w./@-]+\/[01]\.jpg$/.test(url))).toEqual([]);
});
