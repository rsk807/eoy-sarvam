import type { TFunction } from "i18next";

import { EXERCISES, isExercise } from "@/exercises";
import type { ExerciseId } from "@/exercises";
import type { Gym, Workout } from "@/settings";

/** What to do of one exercise. */
export type Sets = {
  sets: number;
  unit: "reps" | "seconds" | "minutes";
  /** Of the unit, in each set. */
  amount: number;
  /** The amount is for one leg, and the other one does the same. */
  eachSide: boolean;
  /** Seconds to rest after a set. */
  rest: number;
};

/** The body is missing when they skipped it in setup. */
export type Person = Pick<Gym, "goal" | "experience"> & Partial<Pick<Gym, "weight" | "height">>;

/** Five exercises with this many sets take about as long as the ring aims for. */
const LEVELS: Record<Gym["experience"], { sets: number; share: number; hold: number; cardio: number }> = {
  Beginner: { sets: 3, share: 0.8, hold: 20, cardio: 10 },
  Intermediate: { sets: 4, share: 1, hold: 30, cardio: 12 },
  Pro: { sets: 5, share: 1.2, hold: 45, cardio: 15 },
};
/** Few heavy reps with a long rest build muscle, and many with a short one burn more. */
const GOALS: Record<Gym["goal"], { reps: number; rest: number }> = {
  "Build Muscle": { reps: 10, rest: 90 },
  "Lose Fat": { reps: 15, rest: 40 },
  "Stay Active": { reps: 12, rest: 45 },
};
const STRETCH = { seconds: 30, rest: 20 };
/** Jumps are hard on the knees, so there are never many. */
const JUMPS = { reps: 8, maxSets: 3 };
const FEWEST_REPS = 4;

const HELD: ReadonlySet<ExerciseId> = new Set([
  "plank",
  "superman",
  "mountainClimber",
  "fastSkipping",
  "ropeJump",
]);
const ONE_SIDED: ReadonlySet<ExerciseId> = new Set([
  "lunge",
  "kickback",
  "pistolSquat",
  "hipFlexor",
  "seatedHamstring",
]);

/** More weight for the same height makes every push-up and jump heavier, so they get fewer and rest longer. */
const loadOf = ({ weight, height }: Person) => {
  const index = weight && height ? weight / (height / 100) ** 2 : 0;
  return index >= 30
    ? { share: 0.75, rest: 20 }
    : index >= 25
      ? { share: 0.9, rest: 10 }
      : { share: 1, rest: 0 };
};

/** Worked out on the phone, because the weight and height never leave it. */
export const planFor = (id: ExerciseId, person: Person): Sets => {
  const { category, bodyOnly, level } = EXERCISES[id];
  const { sets, share, hold, cardio } = LEVELS[person.experience];
  const goal = GOALS[person.goal];
  const load = loadOf(person);
  const eachSide = ONE_SIDED.has(id);
  const rest = goal.rest + load.rest;
  if (HELD.has(id)) {
    return { sets, unit: "seconds", amount: Math.round((hold * load.share) / 5) * 5, eachSide, rest };
  }
  if (category === "stretching") {
    return { sets, unit: "seconds", amount: STRETCH.seconds, eachSide, rest: STRETCH.rest };
  }
  if (category === "cardio") {
    return { sets: 1, unit: "minutes", amount: cardio, eachSide, rest };
  }
  const isJump = category === "plyometrics";
  // With a bar or a machine they choose the weight, so only the goal counts.
  const reps =
    (isJump ? JUMPS.reps : goal.reps) *
    (bodyOnly ? share * load.share : 1) *
    (isJump ? load.share : 1) *
    (level === "expert" ? 0.5 : 1);
  return {
    sets: isJump ? Math.min(JUMPS.maxSets, sets - 1) : sets,
    unit: "reps",
    amount: Math.max(FEWEST_REPS, Math.round(reps)),
    eachSide,
    rest,
  };
};

/** How long a set runs by the clock. Reps have no clock. */
export const secondsOf = ({ unit, amount, eachSide }: Sets) =>
  unit === "reps" ? undefined : amount * (unit === "minutes" ? 60 : 1) * (eachSide ? 2 : 1);

/** 3 × 12 reps. */
export const setsText = ({ sets, unit, amount, eachSide }: Sets, t: TFunction) => {
  const text =
    unit === "minutes"
      ? t("gym.minutes", { amount })
      : t(unit === "reps" ? "gym.reps" : "gym.seconds", { sets, amount });
  return eachSide ? t("gym.eachSide", { sets: text }) : text;
};

export type PlanOf = (id: ExerciseId) => Sets;

export const setsDone = ({ sets }: Workout, id: ExerciseId) => sets[id] ?? 0;

/** The exercise to go on with, or undefined when every set is done. */
export const nextExercise = (workout: Workout, planOf: PlanOf) =>
  workout.ids.filter(isExercise).find((id) => setsDone(workout, id) < planOf(id).sets);

/** Counts a set that ended at that moment, and starts the rest unless it was the last one. */
export const finishSet = (workout: Workout, id: ExerciseId, planOf: PlanOf, at: number): Workout => {
  const { sets, rest } = planOf(id);
  const next = {
    ids: workout.ids,
    sets: { ...workout.sets, [id]: Math.min(sets, setsDone(workout, id) + 1) },
  };
  return nextExercise(next, planOf)
    ? { ...next, timer: { kind: "rest", id, seconds: rest, endsAt: at + rest * 1000 } }
    : next;
};

/** Catches up with timers that ran out, also while the phone was locked. */
export const settle = (workout: Workout, planOf: PlanOf, now: number): Workout => {
  const { timer, ids, sets } = workout;
  if (!timer || timer.endsAt > now) {
    return workout;
  }
  return timer.kind === "set" && isExercise(timer.id)
    ? settle(finishSet(workout, timer.id, planOf, timer.endsAt), planOf, now)
    : { ids, sets };
};
