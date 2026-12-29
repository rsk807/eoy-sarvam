import { getLocales } from "expo-localization";
import { createMMKV } from "react-native-mmkv";
import { z } from "zod";
import { create } from "zustand";

import type { Outfit } from "@/cat-clothes";
import { addCatch } from "@/check-in";
import type { Caught } from "@/check-in";
import { isLanguage, pickLanguage } from "@/languages";
import type { Language } from "@/languages";
import { progressSchema } from "@/progress";
import type { Progress } from "@/progress";
import { addPutOff, keepOpen } from "@/put-off";
import type { PutOffs } from "@/put-off";
import { ALL_ON, NIGHT, NO_TIMER } from "@/reminders";
import type { QuietHours, ReminderKind, ReminderSwitches, TodoTimes, WaterTimer } from "@/reminders";

/** The same in every language. */
export const APP_NAME = "Dopify";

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
const OUTFIT = "outfit";
const ADDED_APPS = "added-apps";
const FAMILY = "family";
const APPEARANCE = "appearance";
const BACKGROUND = "background";
const LANGUAGE = "language";
const HELD_BREAK = "held-break";
const CLAIMED_CALLS = "claimed-calls";
const LAST_BLOCKED = "last-blocked";
const BEDTIME_MODE = "bedtime-mode";
const REMINDERS = "reminders";
const QUIET_HOURS = "quiet-hours";
const TODO_TIMES = "todo-times";
const LAST_GLASS = "last-glass";
const BREAK_WARNING = "break-warning";
const AGENT_ALERT = "agent-alert";
const WATER_TIMER = "water-timer";
const GLASS_ML = "glass-ml";
const WATER_LITERS = "water-liters";
const GLASS_ASKED = "glass-asked";
const CHAI_MADE = "chai-made";
const PROGRESS = "progress";
const SHOW_USERNAME = "show-username";
const OPENED_WEEK = "opened-week";
const LAST_CHECK_IN = "last-check-in";
const CAUGHT = "caught";
const TODO_DEFERRALS = "todo-deferrals";
const TODO_NUDGES = "todo-nudges";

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

const remindersSchema = z.object({ streak: z.boolean(), water: z.boolean(), todos: z.boolean() });
const todoTimesSchema = z.record(z.string(), z.number());
const caughtSchema = z.object({ day: z.string(), count: z.number(), tryAt: z.number() });
const todoDeferralsSchema = z.record(z.string(), z.number());
const todoNudgesSchema = z.record(z.string(), z.number());
const quietHoursSchema = z.object({ on: z.boolean(), from: z.number(), to: z.number() });
const waterTimerSchema = z.object({ on: z.boolean(), minutes: z.number(), since: z.number() });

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

const addedAppsSchema = z.array(
  z.object({
    /** The package name. */
    id: z.string(),
    name: z.string(),
    /** A small PNG in base64, so it shows without asking Android for every icon. */
    icon: z.string().optional(),
    /** The day in India from which it is no longer locked, once they took it off. */
    freeFrom: z.string().optional(),
  }),
);
export type AddedApp = z.infer<typeof addedAppsSchema>[number];

const outfitSchema = z.object({
  hat: z.string().optional(),
  face: z.string().optional(),
  neck: z.string().optional(),
});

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

/** For what the app can do without, so a damaged copy does not keep it from opening. */
const readOptional = <Value>(key: string, schema: z.ZodType<Value>) => {
  try {
    return readSaved(key, schema);
  } catch (error) {
    console.error(`${key} was damaged:`, error);
    storage.remove(key);
    return undefined;
  }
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
  reminders: ReminderSwitches;
  setReminder: (kind: ReminderKind, on: boolean) => void;
  /** No reminder comes between these times. */
  quietHours: QuietHours;
  setQuietHours: (quietHours: QuietHours) => void;
  /** Tells them when one minute of a break is left. */
  breakWarning: boolean;
  setBreakWarning: (on: boolean) => void;
  /** Tells them when a long run of the agent is over. */
  agentAlert: boolean;
  setAgentAlert: (on: boolean) => void;
  /** When to remind them of a to-do, for the ones they picked a time for. */
  todoTimes: TodoTimes;
  setTodoTime: (id: string, minutes: number) => void;
  /** How often they said "not now" to a to-do. */
  todoDeferrals: PutOffs;
  putOffTodo: (id: string) => void;
  /** When to remind them once more of a to-do, in milliseconds. */
  todoNudges: Record<string, number>;
  setTodoNudge: (id: string, at: number) => void;
  /** Forgets what was saved for every other to-do. */
  keepTodos: (openIds: Array<string>) => void;
  /** When they last answered or skipped the question on the blocked screen. */
  lastCheckInAt: number | undefined;
  setLastCheckInAt: (at: number) => void;
  /** Kept on this phone and never sent anywhere. */
  caught: Caught | undefined;
  /** They noticed that this try was only a habit. */
  catchTry: (tryAt: number) => void;
  /** When they last logged a glass of water on this phone. */
  lastGlassAt: number | undefined;
  setLastGlassAt: (at: number) => void;
  /** Reminds them of water some time after each glass, instead of at set times. */
  waterTimer: WaterTimer;
  setWaterTimer: (timer: { on: boolean; minutes: number }) => void;
  /** How much their glass holds. Undefined until they say. */
  glassMl: number | undefined;
  /** Also true after they skipped the question. */
  glassAsked: boolean;
  setGlassMl: (glassMl: number) => void;
  skipGlassSize: () => void;
  /** The daily goal they chose. Undefined while it follows their weight. */
  waterLiters: number | undefined;
  setWaterLiters: (liters: number | undefined) => void;
  /** Whether their name is on the weekly card. */
  showUsername: boolean;
  setShowUsername: (on: boolean) => void;
  /** The Monday of the last weekly card they opened. */
  openedWeek: string | undefined;
  setOpenedWeek: (monday: string) => void;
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
  /** What the cat wears. */
  outfit: Outfit;
  setOutfit: (outfit: Outfit) => void;
  /** What they locked on top of the three in APPS, newest first. Kept on this phone. */
  addedApps: Array<AddedApp>;
  setAddedApps: (apps: Array<AddedApp>) => void;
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
  reminders: readSaved(REMINDERS, remindersSchema) ?? ALL_ON,
  setReminder: (kind, on) => {
    const reminders = { ...get().reminders, [kind]: on };
    storage.set(REMINDERS, JSON.stringify(reminders));
    set({ reminders });
  },
  quietHours: readSaved(QUIET_HOURS, quietHoursSchema) ?? NIGHT,
  setQuietHours: (quietHours) => {
    storage.set(QUIET_HOURS, JSON.stringify(quietHours));
    set({ quietHours });
  },
  breakWarning: storage.getBoolean(BREAK_WARNING) ?? true,
  setBreakWarning: (breakWarning) => {
    storage.set(BREAK_WARNING, breakWarning);
    set({ breakWarning });
  },
  agentAlert: storage.getBoolean(AGENT_ALERT) ?? true,
  setAgentAlert: (agentAlert) => {
    storage.set(AGENT_ALERT, agentAlert);
    set({ agentAlert });
  },
  todoTimes: readSaved(TODO_TIMES, todoTimesSchema) ?? {},
  setTodoTime: (id, minutes) => {
    const todoTimes = { ...get().todoTimes, [id]: minutes };
    storage.set(TODO_TIMES, JSON.stringify(todoTimes));
    set({ todoTimes });
  },
  todoDeferrals: readOptional(TODO_DEFERRALS, todoDeferralsSchema) ?? {},
  putOffTodo: (id) => {
    const todoDeferrals = addPutOff(get().todoDeferrals, id);
    storage.set(TODO_DEFERRALS, JSON.stringify(todoDeferrals));
    set({ todoDeferrals });
  },
  todoNudges: readOptional(TODO_NUDGES, todoNudgesSchema) ?? {},
  setTodoNudge: (id, at) => {
    const todoNudges = { ...get().todoNudges, [id]: at };
    storage.set(TODO_NUDGES, JSON.stringify(todoNudges));
    set({ todoNudges });
  },
  keepTodos: (openIds) => {
    const saved = get();
    const todoDeferrals = keepOpen(saved.todoDeferrals, openIds);
    const todoNudges = keepOpen(saved.todoNudges, openIds);
    if (todoDeferrals !== saved.todoDeferrals || todoNudges !== saved.todoNudges) {
      storage.set(TODO_DEFERRALS, JSON.stringify(todoDeferrals));
      storage.set(TODO_NUDGES, JSON.stringify(todoNudges));
      set({ todoDeferrals, todoNudges });
    }
  },
  lastCheckInAt: storage.getNumber(LAST_CHECK_IN),
  setLastCheckInAt: (lastCheckInAt) => {
    storage.set(LAST_CHECK_IN, lastCheckInAt);
    set({ lastCheckInAt });
  },
  caught: readOptional(CAUGHT, caughtSchema),
  catchTry: (tryAt) => {
    const caught = addCatch(get().caught, tryAt);
    storage.set(CAUGHT, JSON.stringify(caught));
    set({ caught });
  },
  lastGlassAt: storage.getNumber(LAST_GLASS),
  setLastGlassAt: (lastGlassAt) => {
    storage.set(LAST_GLASS, lastGlassAt);
    set({ lastGlassAt });
  },
  waterTimer: readSaved(WATER_TIMER, waterTimerSchema) ?? NO_TIMER,
  setWaterTimer: (timer) => {
    const waterTimer = { ...timer, since: Date.now() };
    storage.set(WATER_TIMER, JSON.stringify(waterTimer));
    set({ waterTimer });
  },
  glassMl: storage.getNumber(GLASS_ML),
  glassAsked: storage.getBoolean(GLASS_ASKED) ?? false,
  setGlassMl: (glassMl) => {
    storage.set(GLASS_ML, glassMl);
    storage.set(GLASS_ASKED, true);
    set({ glassMl, glassAsked: true });
  },
  skipGlassSize: () => {
    storage.set(GLASS_ASKED, true);
    set({ glassAsked: true });
  },
  waterLiters: storage.getNumber(WATER_LITERS),
  setWaterLiters: (waterLiters) => {
    if (waterLiters === undefined) {
      storage.remove(WATER_LITERS);
    } else {
      storage.set(WATER_LITERS, waterLiters);
    }
    set({ waterLiters });
  },
  showUsername: storage.getBoolean(SHOW_USERNAME) ?? false,
  setShowUsername: (showUsername) => {
    storage.set(SHOW_USERNAME, showUsername);
    set({ showUsername });
  },
  openedWeek: storage.getString(OPENED_WEEK),
  setOpenedWeek: (openedWeek) => {
    storage.set(OPENED_WEEK, openedWeek);
    set({ openedWeek });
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
  outfit: readSaved(OUTFIT, outfitSchema) ?? {},
  setOutfit: (outfit) => {
    storage.set(OUTFIT, JSON.stringify(outfit));
    set({ outfit });
  },
  addedApps: readSaved(ADDED_APPS, addedAppsSchema) ?? [],
  setAddedApps: (addedApps) => {
    storage.set(ADDED_APPS, JSON.stringify(addedApps));
    set({ addedApps });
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
      reminders: ALL_ON,
      quietHours: NIGHT,
      breakWarning: true,
      agentAlert: true,
      todoTimes: {},
      todoDeferrals: {},
      todoNudges: {},
      lastCheckInAt: undefined,
      caught: undefined,
      lastGlassAt: undefined,
      waterTimer: NO_TIMER,
      glassMl: undefined,
      glassAsked: false,
      waterLiters: undefined,
      showUsername: false,
      openedWeek: undefined,
      onboarded: false,
      gym: undefined,
      family: [],
      heldBreak: undefined,
      workout: undefined,
      outfit: {},
      addedApps: [],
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

/** Kept for the widget, which Android can draw while the app is closed and the phone is offline. */
export const savedProgress = {
  get: () => readSaved(PROGRESS, progressSchema),
  set: (progress: Progress) => {
    storage.set(PROGRESS, JSON.stringify(progress));
  },
  clear: () => {
    storage.remove(PROGRESS);
  },
};

export const useLanguage = () => useSettings((settings) => settings.language);

/** The day in India when the cat last made chai from start to end. After that it hurries. */
export const chaiMade = {
  get: () => storage.getString(CHAI_MADE),
  set: (day: string) => {
    storage.set(CHAI_MADE, day);
  },
};

/** The app that the blocker stopped last, which is most likely the one a break is for. */
export const lastBlocked = {
  get: () => APPS.find(({ id }) => id === storage.getString(LAST_BLOCKED))?.id,
  set: (id: string) => {
    storage.set(LAST_BLOCKED, id);
  },
};
