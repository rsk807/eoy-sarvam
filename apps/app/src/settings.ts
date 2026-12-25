import { createMMKV } from "react-native-mmkv";
import { z } from "zod";
import { create } from "zustand";

export const APPS = [
  { id: "com.instagram.android", name: "Instagram" },
  { id: "com.google.android.youtube", name: "YouTube" },
  { id: "com.snapchat.android", name: "Snapchat" },
] as const;

const storage = createMMKV({ id: "settings" });
const ONBOARDED = "onboarded";
const UNGUARDED = "unguarded";
const PENDING_UNLOCK = "pending-unlock";
const GYM = "gym";
const FAMILY = "family";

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
    /** What the user calls this person. Empty when they removed the guessed one. */
    tag: z.string().optional(),
  }),
);
export type FamilyMember = z.infer<typeof familySchema>[number];

const readSaved = <Value>(key: string, schema: z.ZodType<Value>) => {
  const saved = storage.getString(key);
  return saved === undefined ? undefined : schema.parse(JSON.parse(saved));
};

const readUnguarded = () => (storage.getString(UNGUARDED) ?? "").split(",").filter(Boolean);

type Settings = {
  onboarded: boolean;
  /** The apps the user switched off. Storing these keeps new apps guarded by default. */
  unguarded: Array<string>;
  /** Undefined until the user fills it in. Body details and contacts never leave this phone. */
  gym: Gym | undefined;
  family: Array<FamilyMember>;
  saveGym: (gym: Gym) => void;
  saveFamily: (family: Array<FamilyMember>) => void;
  finishOnboarding: () => void;
  setGuarded: (id: string, guarded: boolean) => void;
  reset: () => void;
};

export const useSettings = create<Settings>((set, get) => ({
  onboarded: storage.getBoolean(ONBOARDED) ?? false,
  unguarded: readUnguarded(),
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
  finishOnboarding: () => {
    storage.set(ONBOARDED, true);
    set({ onboarded: true });
  },
  setGuarded: (id, guarded) => {
    const others = get().unguarded.filter((app) => app !== id);
    const unguarded = guarded ? others : [...others, id];
    storage.set(UNGUARDED, unguarded.join(","));
    set({ unguarded });
  },
  reset: () => {
    storage.clearAll();
    set({ onboarded: false, unguarded: [], gym: undefined, family: [] });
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
