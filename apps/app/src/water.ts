import { randomUUID } from "expo-crypto";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import { useLogWater, useMe } from "@/me";
import { useSettings } from "@/settings";
import { clockText, useNow } from "@/time";
import { DEFAULT_GLASS_ML, waterGoal } from "@/water-goal";

/** How much a number of glasses comes to, such as 1.5L. */
export const useGlassesText = () => {
  const { t } = useTranslation();
  const glassMl = useSettings((settings) => settings.glassMl) ?? DEFAULT_GLASS_ML;
  return (glasses: number) => t("units.liters", { liters: Number(((glasses * glassMl) / 1000).toFixed(2)) });
};

/** The daily goal they chose or that suits their weight, in glasses of their size. */
export const useTargetGlasses = () =>
  useSettings(({ gym, glassMl, waterLiters }) => waterGoal(gym?.weight, glassMl, waterLiters).glasses);

/** Asks once how big their glass is. Skipping it counts as an answer. */
export const useAskGlassSize = () => {
  const router = useRouter();
  return () => {
    if (!useSettings.getState().glassAsked) {
      router.navigate("/glass-size");
    }
  };
};

/** Logs one glass. The key is made once per tap, so a retry cannot count it twice. */
export const useDrink = () => {
  const { mutate, isPending, data, error } = useLogWater();
  const askGlassSize = useAskGlassSize();
  return {
    isPending,
    /** What the last glass paid. */
    earned: data?.earned,
    error,
    drink: () => mutate(randomUUID(), { onSuccess: askGlassSize }),
  };
};

/** What is left until the next glass counts, kept up to date. Undefined when it counts now. */
export const useGlassWait = () => {
  const { t } = useTranslation();
  const { data: me, dataUpdatedAt } = useMe();
  const now = useNow();
  const wait = me?.water.wait;
  if (!wait) {
    return undefined;
  }
  // Counted from the answer of the server, because the clock of the phone can be wrong.
  const left = wait.left - Math.max(0, Math.floor((now - dataUpdatedAt) / 1000));
  return left > 0
    ? {
        clock: clockText(left),
        minutes: `${Math.ceil(left / 60)} ${t("units.min")}`,
        part: left / wait.seconds,
      }
    : undefined;
};
