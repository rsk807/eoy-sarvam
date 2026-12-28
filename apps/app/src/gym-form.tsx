import { useState } from "react";
import { Pressable } from "react-native";

import { useSettings } from "@/settings";
import type { Gym } from "@/settings";
import { Icon } from "@/ui";
import type { IconName } from "@/ui";
import { DEFAULT_GLASS_ML, stepLiters, suggestLiters, waterGoal } from "@/water-goal";

const START: Gym = { weight: 72, height: 176, goal: "Build Muscle", experience: "Intermediate" };
export const LIMITS = { weight: { min: 40, max: 180 }, height: { min: 100, max: 250 } };

/** The body details and the water goal being edited. Nothing is stored until the screen saves them. */
export const useGymForm = () => {
  const { gym, saveGym, glassMl, setGlassMl, waterLiters, setWaterLiters } = useSettings();
  const [form, setForm] = useState(gym ?? START);
  const [glass, setGlass] = useState(glassMl ?? DEFAULT_GLASS_ML);
  const [chosen, setChosen] = useState(waterLiters);
  const suggested = suggestLiters(form.weight);
  const liters = chosen ?? suggested;
  return {
    form,
    change: (part: Partial<Gym>) => setForm({ ...form, ...part }),
    save: (part: Partial<Gym> = {}) => {
      saveGym({ ...form, ...part });
      setWaterLiters(chosen);
      setGlassMl(glass);
    },
    water: {
      ...waterGoal(form.weight, glass, chosen),
      amount: liters,
      suggested,
      glass,
      setGlass,
      /** Back on the suggestion it follows their weight again. */
      step: (by: 1 | -1) => {
        const next = stepLiters(liters, by);
        setChosen(next === suggested ? undefined : next);
      },
      useSuggested: () => setChosen(undefined),
    },
  };
};

export function StepButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      className={`h-10 w-10 items-center justify-center rounded-full border border-line-deep active:opacity-70 ${disabled ? "opacity-50" : ""}`}
    >
      <Icon name={icon} size={18} />
    </Pressable>
  );
}
