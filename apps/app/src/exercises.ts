import type { Gym } from "@/settings";

type Exercise = {
  level: "beginner" | "intermediate" | "expert";
  category: "strength" | "cardio" | "plyometrics" | "stretching";
  /** Needs nothing but a floor. */
  bodyOnly: boolean;
  /** The folder with its photos in free-exercise-db. */
  photos: string;
};

const body = (
  photos: string,
  category: Exercise["category"],
  level: Exercise["level"] = "beginner",
): Exercise => ({ level, category, bodyOnly: true, photos });
const gym = (
  photos: string,
  category: Exercise["category"],
  level: Exercise["level"] = "beginner",
): Exercise => ({ level, category, bodyOnly: false, photos });

/** From github.com/yuhonas/free-exercise-db, with its level, category and equipment. */
export const EXERCISES = {
  squat: body("Bodyweight_Squat", "strength"),
  pushUp: body("Pushups", "strength"),
  plank: body("Plank", "strength"),
  lunge: body("Bodyweight_Walking_Lunge", "strength"),
  bridge: body("Butt_Lift_Bridge", "strength"),
  crunch: body("Crunches", "strength"),
  kickback: body("Glute_Kickback", "strength"),
  jumpSquat: body("Freehand_Jump_Squat", "strength", "intermediate"),
  russianTwist: body("Russian_Twist", "strength", "intermediate"),
  handstandPushUp: body("Handstand_Push-Ups", "strength", "expert"),
  mountainClimber: body("Mountain_Climbers", "plyometrics"),
  longJump: body("Standing_Long_Jump", "plyometrics"),
  scissorsJump: body("Scissors_Jump", "plyometrics"),
  starJump: body("Star_Jump", "plyometrics"),
  fastSkipping: body("Fast_Skipping", "plyometrics"),
  tuckJump: body("Knee_Tuck_Jump", "plyometrics"),
  rocketJump: body("Rocket_Jump", "plyometrics"),
  frogHop: body("Frog_Hops", "plyometrics", "intermediate"),
  catStretch: body("Cat_Stretch", "stretching"),
  childsPose: body("Childs_Pose", "stretching"),
  toeTouch: body("Standing_Toe_Touches", "stretching"),
  superman: body("Superman", "stretching"),
  hipFlexor: body("Kneeling_Hip_Flexor", "stretching"),
  upwardStretch: body("Upward_Stretch", "stretching"),
  seatedHamstring: body("Seated_Floor_Hamstring_Stretch", "stretching"),
  barbellSquat: gym("Barbell_Squat", "strength"),
  benchPress: gym("Barbell_Bench_Press_-_Medium_Grip", "strength"),
  curl: gym("Dumbbell_Bicep_Curl", "strength"),
  row: gym("Bent_Over_Barbell_Row", "strength"),
  legPress: gym("Leg_Press", "strength"),
  pulldown: gym("Wide-Grip_Lat_Pulldown", "strength"),
  deadlift: gym("Barbell_Deadlift", "strength", "intermediate"),
  shoulderPress: gym("Dumbbell_Shoulder_Press", "strength", "intermediate"),
  pistolSquat: gym("Kettlebell_Pistol_Squat", "strength", "expert"),
  treadmill: gym("Running_Treadmill", "cardio"),
  bike: gym("Bicycling_Stationary", "cardio"),
  rowing: gym("Rowing_Stationary", "cardio", "intermediate"),
  ropeJump: gym("Rope_Jumping", "cardio", "intermediate"),
} as const satisfies Record<string, Exercise>;
export type ExerciseId = keyof typeof EXERCISES;

/** One fixed version, so a change over there cannot break or swap our photos. */
const PHOTOS =
  "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@a304abf2afcf2d2e89db658431f2a1ae52b5ebf1/exercises";
/** How the exercise starts and how it ends. */
export const photosOf = (id: ExerciseId) =>
  [`${PHOTOS}/${EXERCISES[id].photos}/0.jpg`, `${PHOTOS}/${EXERCISES[id].photos}/1.jpg`] as const;

export const PLACES = ["gym", "home"] as const;
export type Place = (typeof PLACES)[number];

const LEVELS: Record<Gym["experience"], ReadonlyArray<Exercise["level"]>> = {
  Beginner: ["beginner"],
  Intermediate: ["beginner", "intermediate"],
  Pro: ["beginner", "intermediate", "expert"],
};

type Part = { count: number; fits: (exercise: Exercise, id: ExerciseId) => boolean };

const BUILD_MUSCLE: ReadonlyArray<Part> = [
  { count: 4, fits: ({ category }) => category === "strength" },
  { count: 1, fits: ({ category }) => category !== "strength" && category !== "stretching" },
];
const STAY_ACTIVE: ReadonlyArray<Part> = [
  { count: 3, fits: ({ category }) => category === "stretching" },
  { count: 2, fits: ({ category, bodyOnly }) => category !== "stretching" && bodyOnly },
];
const isJump: Part["fits"] = ({ category }) => category === "plyometrics";
/** Such as squats, bridges and planks. A jump squat is a jump too. */
const isCalm: Part["fits"] = ({ category, bodyOnly }, id) =>
  category === "strength" && bodyOnly && id !== "jumpSquat";

/** How many of which exercises make up a suggestion. Jumps are hard on the knees, so there are at most two. */
const MIXES: Record<Gym["goal"], Record<Place, ReadonlyArray<Part>>> = {
  "Build Muscle": { gym: BUILD_MUSCLE, home: BUILD_MUSCLE },
  "Lose Fat": {
    gym: [
      { count: 2, fits: ({ category }) => category === "cardio" },
      { count: 1, fits: isJump },
      { count: 2, fits: isCalm },
    ],
    // There is no cardio without a machine or a rope.
    home: [
      { count: 3, fits: isCalm },
      { count: 2, fits: isJump },
    ],
  },
  "Stay Active": { gym: STAY_ACTIVE, home: STAY_ACTIVE },
};

/** A number that looks random but is always the same for the same text. */
const scatter = (text: string) => {
  let hash = 2_166_136_261;
  for (const letter of text) {
    hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 16_777_619);
  }
  hash = Math.imul(hash ^ (hash >>> 15), 2_246_822_507);
  return (hash ^ (hash >>> 13)) >>> 0;
};

export const isExercise = (id: string): id is ExerciseId => id in EXERCISES;

/** Exercises to try, chosen on the phone. The same seed always gives the same ones. */
export const suggestWorkout = ({
  goal,
  experience,
  place,
  seed,
}: Pick<Gym, "goal" | "experience"> & { place: Place; seed: string }): Array<ExerciseId> => {
  const levels = LEVELS[experience];
  const possible = Object.keys(EXERCISES)
    .filter(isExercise)
    .filter((id) => levels.includes(EXERCISES[id].level) && (place === "gym" || EXERCISES[id].bodyOnly))
    .map((id) => ({ id, order: scatter(`${seed} ${id}`) }))
    .sort((a, b) => a.order - b.order);
  return MIXES[goal][place].flatMap(({ count, fits }) =>
    possible
      .filter(({ id }) => fits(EXERCISES[id], id))
      .slice(0, count)
      .map(({ id }) => id),
  );
};
