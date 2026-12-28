import { randomUUID } from "expo-crypto";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import { useLogWater } from "@/me";
import { useSettings } from "@/settings";
import { DEFAULT_GLASS_ML, waterGoal } from "@/water-goal";

/** How much a number of glasses comes to, such as 1.5L. */
export const useGlassesText = () => {
  const { t } = useTranslation();
  const glassMl = useSettings((settings) => settings.glassMl) ?? DEFAULT_GLASS_ML;
  return (glasses: number) => t("units.liters", { liters: Number(((glasses * glassMl) / 1000).toFixed(2)) });
};

/** The daily goal for their weight and their glass, as far as they have filled those in. */
export const useTargetGlasses = () =>
  useSettings(({ gym, glassMl }) => waterGoal(gym?.weight, glassMl).glasses);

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
  const { mutate, isPending, isSuccess, error } = useLogWater();
  const askGlassSize = useAskGlassSize();
  return {
    isPending,
    isSuccess,
    error,
    drink: () => mutate(randomUUID(), { onSuccess: askGlassSize }),
  };
};
