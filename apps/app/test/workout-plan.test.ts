import { describe, expect, test } from "bun:test";

import { EXERCISES, isExercise } from "@/exercises";
import type { ExerciseId } from "@/exercises";
import { finishSet, nextExercise, planFor, secondsOf, settle } from "@/workout-plan";
import type { Person } from "@/workout-plan";

const IDS = Object.keys(EXERCISES).filter(isExercise);
const LIFTER: Person = { goal: "Build Muscle", experience: "Intermediate", weight: 70, height: 176 };
const RANGES = { reps: [4, 18], seconds: [15, 45], minutes: [10, 15] } as const;
const planOf = (id: ExerciseId) => planFor(id, LIFTER);

describe("the plan", () => {
  test("follows the goal", () => {
    expect(planFor("squat", LIFTER)).toMatchObject({ sets: 4, unit: "reps", amount: 10, rest: 90 });
    expect(planFor("squat", { ...LIFTER, goal: "Lose Fat" })).toMatchObject({ amount: 15, rest: 40 });
  });

  test("follows the experience", () => {
    const sets = (["Beginner", "Intermediate", "Pro"] as const).map(
      (experience) => planFor("pushUp", { ...LIFTER, experience }).sets,
    );
    expect(sets).toEqual([3, 4, 5]);
  });

  test("gives a heavier person fewer push-ups and jumps, and more rest", () => {
    const heavy = { ...LIFTER, weight: 110 };
    for (const id of ["pushUp", "starJump"] as const) {
      expect(planFor(id, heavy).amount).toBeLessThan(planOf(id).amount);
      expect(planFor(id, heavy).rest).toBeGreaterThan(planOf(id).rest);
    }
    expect(planFor("legPress", heavy).amount).toBe(planOf("legPress").amount);
  });

  test("looks at the weight together with the height", () => {
    const tall = planFor("pushUp", { ...LIFTER, weight: 90, height: 195 });
    const short = planFor("pushUp", { ...LIFTER, weight: 90, height: 160 });
    expect(short.amount).toBeLessThan(tall.amount);
  });

  test("is sensible for everyone, also without a weight and height", () => {
    for (const goal of ["Build Muscle", "Lose Fat", "Stay Active"] as const) {
      for (const experience of ["Beginner", "Intermediate", "Pro"] as const) {
        for (const body of [{}, { weight: 40, height: 250 }, { weight: 180, height: 100 }]) {
          for (const id of IDS) {
            const { sets, unit, amount, rest } = planFor(id, { goal, experience, ...body });
            expect(sets).toBeWithin(1, 6);
            expect(rest).toBeWithin(20, 111);
            const [fewest, most] = RANGES[unit];
            expect(amount).toBeWithin(fewest, most + 1);
          }
        }
      }
    }
  });

  test("runs a set for both legs by the clock", () => {
    expect(secondsOf(planOf("hipFlexor"))).toBe(60);
    expect(secondsOf(planOf("plank"))).toBe(30);
    expect(secondsOf(planOf("squat"))).toBeUndefined();
  });
});

describe("a workout", () => {
  const start = { ids: ["squat", "plank"], sets: {} };

  test("rests after a set, then goes on", () => {
    const rested = finishSet(start, "squat", planOf, 0);
    expect(rested).toMatchObject({ sets: { squat: 1 }, timer: { kind: "rest", endsAt: 90_000 } });
    expect(settle(rested, planOf, 89_999)).toBe(rested);
    expect(settle(rested, planOf, 90_000)).toEqual({ ids: start.ids, sets: { squat: 1 } });
  });

  test("goes to the next exercise after the last set, and has no rest at the very end", () => {
    const next = finishSet({ ...start, sets: { squat: 3 } }, "squat", planOf, 0);
    expect(nextExercise(next, planOf)).toBe("plank");
    const end = finishSet({ ...start, sets: { squat: 4, plank: 3 } }, "plank", planOf, 0);
    expect(end).toEqual({ ids: start.ids, sets: { squat: 4, plank: 4 } });
    expect(nextExercise(end, planOf)).toBeUndefined();
  });

  test("counts a set that ran out while the phone was locked, once", () => {
    const running = {
      ...start,
      timer: { kind: "set" as const, id: "plank", seconds: 30, endsAt: 30_000 },
    };
    expect(settle(running, planOf, 30_000)).toMatchObject({
      sets: { plank: 1 },
      timer: { kind: "rest", endsAt: 120_000 },
    });
    expect(settle(running, planOf, 600_000)).toEqual({ ids: start.ids, sets: { plank: 1 } });
  });
});
