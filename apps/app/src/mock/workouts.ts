import type { Gym } from "@/settings";

// One exercise for each goal. Replace these with suggestions from the API.

type Workout = {
  area: string;
  name: string;
  target: string;
  volume: Record<Gym["experience"], string>;
  /** How long it takes, which fills the ring. */
  minutes: number;
};

const WORKOUTS: Record<Gym["goal"], Workout> = {
  "Build Muscle": {
    area: "Upper Body",
    name: "Incline Dumbbell Press",
    target: "Chest & Shoulders",
    volume: { Beginner: "2 sets x 10 reps", Intermediate: "3 sets x 10 reps", Pro: "4 sets x 8 reps" },
    minutes: 25,
  },
  "Lose Fat": {
    area: "Full Body",
    name: "Dumbbell Thrusters",
    target: "Legs & Shoulders",
    volume: { Beginner: "2 sets x 10 reps", Intermediate: "3 sets x 12 reps", Pro: "4 sets x 15 reps" },
    minutes: 20,
  },
  "Stay Active": {
    area: "Lower Body",
    name: "Goblet Squats",
    target: "Legs & Core",
    volume: { Beginner: "2 sets x 8 reps", Intermediate: "3 sets x 10 reps", Pro: "4 sets x 12 reps" },
    minutes: 15,
  },
};

/** Without gym details it suggests the easiest one. */
export const suggestWorkout = (gym: Gym | undefined) => {
  const level = gym?.experience ?? "Beginner";
  const { volume, ...workout } = WORKOUTS[gym?.goal ?? "Stay Active"];
  return { ...workout, level, volume: volume[level] };
};
