import { randomUUID } from "expo-crypto";

import { useLogWater } from "@/me";
import { useSettings } from "@/settings";
import { LITERS_PER_GLASS, waterGoal } from "@/water-goal";

const DEFAULT_TARGET_GLASSES = 8;

/** How much a number of glasses comes to, such as 1.5L. */
export const glassesText = (glasses: number) => `${(glasses * LITERS_PER_GLASS).toFixed(1)}L`;

/** The daily goal for the user's weight, once they have filled it in. */
export const useTargetGlasses = () =>
  useSettings(({ gym }) => (gym ? waterGoal(gym.weight).glasses : DEFAULT_TARGET_GLASSES));

/** Logs one glass. The key is made once per tap, so a retry cannot count it twice. */
export const useDrink = () => {
  const { mutate, isPending, isSuccess, error } = useLogWater();
  return { isPending, isSuccess, error, drink: () => mutate(randomUUID()) };
};
