import { getLocales } from "expo-localization";
import { createMMKV } from "react-native-mmkv";
import { z } from "zod";
import { create } from "zustand";

import { isLanguage, pickLanguage } from "@/languages";
import type { Language } from "@/languages";

/** The same in every language. */
export const APP_NAME = "Stop Procrastinating";

export const APPS = [
  { id: "com.instagram.android", name: "Instagram" },
  { id: "com.google.android.youtube", name: "YouTube" },
  { id: "com.snapchat.android", name: "Snapchat" },
] as const;

/** System follows the phone. */
export const APPEARANCES = ["system", "light", "dark"] as const;
export type Appearance = (typeof APPEARANCES)[number];

export const SCENES = ["lake", "ocean", "aurora", "desert"] as const;
export type SceneName = (typeof SCENES)[number];
/** Daily shows another scene each day. */
export const BACKGROUNDS = ["daily", ...SCENES] as const;
export type Background = (typeof BACKGROUNDS)[number];

const storage = createMMKV({ id: "settings" });
const ONBOARDED = "onboarded";
const PENDING_UNLOCK = "pending-unlock";
const GYM = "gym";
const GYM_STATUS = "gym-status";
const WORKOUT = "workout";
const FAMILY = "family";
const APPEARANCE = "appearance";
const BACKGROUND = "background";
const LANGUAGE = "language";
const HELD_BREAK = "held-break";
const CLAIMED_CALLS = "claimed-calls";
const LAST_BLOCKED = "last-blocked";
const BEDTIME_MODE = "bedtime-mode";

export const GOALS = ["Build Muscle", "Lose Fat", "Stay Active"] as const;
export const EXPERIENCES = ["Beginner", "Intermediate", "Pro"] as const;

const gymSchema = z.object({
  weight: z.number(),
  height: z.number(),
  goal: z.enum(GOALS),
  experience: z.enum(EXPERIENCES),
});
export type Gym = z.infer<typeof gymSchema>;

const familySchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    phone: z.string(),
  }),
);
export type FamilyMember = z.infer<typeof familySchema>[number];

/** A challenge from a friend, as the server sends it. */
export const challengeSchema = z.object({
  id: z.string(),
  from: z.string(),
  title: z.string(),
  proof: z.string(),
  currency: z.enum(["mind", "health", "strength"]),
  reward: z.number(),
  /** How long the break goes on after skipping, when half of it is under a minute. */
  lastSeconds: z.number(),
  /** Which ready-made one it is. Missing when the friend wrote it. */
  idea: z.string().optional(),
});
const heldBreakSchema = challengeSchema.extend({
  /** What was left of the break when the challenge arrived. */
  seconds: z.number(),
});
/** A break that a friend's challenge paused. */
export type HeldBreak = z.infer<typeof heldBreakSchema>;

const gymStatusSchema = z.object({
  /** Strength for one session. */
  reward: z.number(),
  minMinutes: z.number(),
  maxMinutes: z.number(),
  /** The day in India of the last paid session that this phone knows of. */
  paidOn: z.string().nullable(),
  /** The start in milliseconds, on this phone's clock. */
  session: z.object({ id: z.string(), startedAt: z.number() }).nullable(),
});
/** The gym session as the server last described it. */
export type GymStatus = z.infer<typeof gymStatusSchema>;

const workoutSchema = z.object({
  /** The exercises that were suggested when it started. */
  ids: z.array(z.string()),
  /** How many sets of each exercise are done. */
  sets: z.record(z.string(), z.number()).default({}),
  /** A set that runs by the clock, or the rest after one. */
  timer: z
    .object({
      kind: z.enum(["set", "rest"]),
      id: z.string(),
      seconds: z.number(),
      /** In milliseconds, on this phone's clock. */
      endsAt: z.number(),
    })
    .optional(),
});
export type Workout = z.infer<typeof workoutSchema>;

const readSaved = <Value>(key: string, schema: z.ZodType<Value>) => {
  const saved = storage.getString(key);
  return saved === undefined ? undefined : schema.parse(JSON.parse(saved));
};

const readAppearance = () =>
  APPEARANCES.find((appearance) => appearance === storage.getString(APPEARANCE)) ?? "system";

const readBackground = () =>
  BACKGROUNDS.find((background) => background === storage.getString(BACKGROUND)) ?? "daily";

/** Follows the phone until they choose one. */
const readLanguage = (): Language => {
  const saved = storage.getString(LANGUAGE);
  return isLanguage(saved) ? saved : pickLanguage(getLocales().map(({ languageCode }) => languageCode));
};

type Settings = {
  appearance: Appearance;
  setAppearance: (appearance: Appearance) => void;
  background: Background;
  setBackground: (background: Background) => void;
  /** What the whole app is shown in. */
  language: Language;
  setLanguage: (language: Language) => void;
  /** A longer breath on the blocked screen at night. */
  bedtimeMode: boolean;
  setBedtimeMode: (on: boolean) => void;
  onboarded: boolean;
  /** Undefined until the user fills it in. Body details and contacts never leave this phone. */
  gym: Gym | undefined;
  family: Array<FamilyMember>;
  saveGym: (gym: Gym) => void;
  saveFamily: (family: Array<FamilyMember>) => void;
  /** Kept on the phone, so the time comes back even after a restart. */
  heldBreak: HeldBreak | undefined;
  setHeldBreak: (held: HeldBreak | undefined) => void;
  /** The suggestions for the running session. Undefined before the first one. */
  workout: Workout | undefined;
  saveWorkout: (workout: Workout) => void;
  finishOnboarding: () => void;
  reset: () => void;
};

export const useSettings = create<Settings>((set, get) => ({
  appearance: readAppearance(),
  setAppearance: (appearance) => {
    storage.set(APPEARANCE, appearance);
    set({ appearance });
  },
  background: readBackground(),
  setBackground: (background) => {
    storage.set(BACKGROUND, background);
    set({ background });
  },
  language: readLanguage(),
  setLanguage: (language) => {
    storage.set(LANGUAGE, language);
    set({ language });
  },
  bedtimeMode: storage.getBoolean(BEDTIME_MODE) ?? true,
  setBedtimeMode: (bedtimeMode) => {
    storage.set(BEDTIME_MODE, bedtimeMode);
    set({ bedtimeMode });
  },
  onboarded: storage.getBoolean(ONBOARDED) ?? false,
  gym: readSaved(GYM, gymSchema),
  family: readSaved(FAMILY, familySchema) ?? [],
  saveGym: (gym) => {
    storage.set(GYM, JSON.stringify(gym));
    set({ gym });
  },
  saveFamily: (family) => {
    storage.set(FAMILY, JSON.stringify(family));
    set({ family });
  },
  heldBreak: readSaved(HELD_BREAK, heldBreakSchema),
  setHeldBreak: (heldBreak) => {
    if (heldBreak) {
      storage.set(HELD_BREAK, JSON.stringify(heldBreak));
    } else {
      storage.remove(HELD_BREAK);
    }
    set({ heldBreak });
  },
  workout: readSaved(WORKOUT, workoutSchema),
  saveWorkout: (workout) => {
    storage.set(WORKOUT, JSON.stringify(workout));
    set({ workout });
  },
  finishOnboarding: () => {
    storage.set(ONBOARDED, true);
    set({ onboarded: true });
  },
  reset: () => {
    const chosenLanguage = storage.getString(LANGUAGE);
    storage.clearAll();
    // The look and the language belong to the phone and not to the account, so they survive signing out.
    storage.set(APPEARANCE, get().appearance);
    storage.set(BACKGROUND, get().background);
    if (chosenLanguage !== undefined) {
      storage.set(LANGUAGE, chosenLanguage);
    }
    set({
      bedtimeMode: true,
      onboarded: false,
      gym: undefined,
      family: [],
      heldBreak: undefined,
      workout: undefined,
    });
  },
}));

/** Remembers a purchase until its minutes are on the phone, so a crash cannot swallow the coins. */
export const pendingUnlock = {
  get: () => storage.getString(PENDING_UNLOCK),
  set: (key: string) => {
    storage.set(PENDING_UNLOCK, key);
  },
  clear: () => {
    storage.remove(PENDING_UNLOCK);
  },
};

const claimedCallsSchema = z.array(
  z.object({
    /** From the call log. It never leaves the phone. */
    id: z.string(),
    /** Random, and all that the server gets. */
    key: z.string(),
    /** The day in India on which the call ended. */
    day: z.string(),
    /** Missing until the server has answered. */
    earned: z.number().optional(),
  }),
);
/** The family calls that were long enough, so each one is only paid once. */
export const claimedCalls = {
  get: () => readSaved(CLAIMED_CALLS, claimedCallsSchema) ?? [],
  set: (calls: z.infer<typeof claimedCallsSchema>) => {
    storage.set(CLAIMED_CALLS, JSON.stringify(calls));
  },
};

/** Kept on the phone, so the workout timer is right after a restart with no internet. */
export const savedGymStatus = {
  get: () => readSaved(GYM_STATUS, gymStatusSchema),
  set: (status: GymStatus) => {
    storage.set(GYM_STATUS, JSON.stringify(status));
  },
};

export const useLanguage = () => useSettings((settings) => settings.language);

/** The app that the blocker stopped last, which is most likely the one a break is for. */
export const lastBlocked = {
  get: () => APPS.find(({ id }) => id === storage.getString(LAST_BLOCKED))?.id,
  set: (id: string) => {
    storage.set(LAST_BLOCKED, id);
  },
};
