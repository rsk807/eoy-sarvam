import { randomUUID } from "expo-crypto";
import { createMMKV } from "react-native-mmkv";
import { z } from "zod";
import { create } from "zustand";

import { useLogWater } from "@/me";
import { useSettings } from "@/settings";
import { waterGoal } from "@/water-goal";

export const CUP_SIZES = [250, 300, 500] as const;
export const BOTTLE_ML = 500;
const TARGET_STEP_ML = 100;
const TARGET_RANGE = { min: 1000, max: 5000 };
const DEFAULT_TARGET_ML = 2400;

const logSchema = z.array(z.object({ key: z.string(), ml: z.number(), at: z.string(), earned: z.number() }));
const storage = createMMKV({ id: "water" });

const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

type Water = {
  /** What this phone logged. The API only counts glasses, so amounts are kept here. */
  log: z.infer<typeof logSchema>;
  cupMl: number;
  /** Undefined until the user changes it, and then it no longer follows their weight. */
  ownTargetMl: number | undefined;
  add: (entry: z.infer<typeof logSchema>[number]) => void;
  setCup: (ml: number) => void;
  setTarget: (ml: number) => void;
  reset: () => void;
};

export const useWater = create<Water>((set, get) => ({
  log: logSchema.parse(JSON.parse(storage.getString("log") ?? "[]")),
  cupMl: Number(storage.getString("cup") ?? 300),
  ownTargetMl: storage.getString("target") === undefined ? undefined : Number(storage.getString("target")),
  add: (entry) => {
    // Only today is ever shown, so older entries are dropped.
    const log = [...get().log.filter(({ at }) => isToday(at)), entry];
    storage.set("log", JSON.stringify(log));
    set({ log });
  },
  setCup: (cupMl) => {
    storage.set("cup", String(cupMl));
    set({ cupMl });
  },
  setTarget: (ml) => {
    const ownTargetMl = Math.min(TARGET_RANGE.max, Math.max(TARGET_RANGE.min, ml));
    storage.set("target", String(ownTargetMl));
    set({ ownTargetMl });
  },
  reset: () => {
    storage.clearAll();
    set({ log: [], cupMl: 300, ownTargetMl: undefined });
  },
}));

export const litersText = (ml: number) => `${(ml / 1000).toFixed(1)}L`;

/** Today's water. `glasses` is the API's count, which includes glasses logged before a reinstall. */
export const useWaterToday = (glasses: number) => {
  const { log, cupMl, ownTargetMl, setTarget } = useWater();
  const weight = useSettings(({ gym }) => gym?.weight);
  const entries = log.filter(({ at }) => isToday(at)).toReversed();
  const known = entries.reduce((total, { ml }) => total + ml, 0);
  const drunkMl = known + Math.max(0, glasses - entries.length) * cupMl;
  const targetMl =
    ownTargetMl ?? (weight === undefined ? DEFAULT_TARGET_ML : Number(waterGoal(weight).liters) * 1000);
  return {
    entries,
    drunkMl,
    targetMl,
    targetGlasses: Math.round(targetMl / cupMl),
    changeTarget: (steps: 1 | -1) => setTarget(targetMl + steps * TARGET_STEP_ML),
  };
};

/** Logs a drink with the API, then remembers how big it was. */
export const useDrink = () => {
  const log = useLogWater();
  const { add, cupMl } = useWater();
  return {
    error: log.error,
    isPending: log.isPending,
    drink: (ml = cupMl) => {
      const key = randomUUID();
      log.mutate(key, {
        onSuccess: ({ earned }) => add({ key, ml, at: new Date().toISOString(), earned }),
      });
    },
  };
};
