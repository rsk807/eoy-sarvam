import { useState } from "react";
import { Pressable } from "react-native";

import { useSettings } from "@/settings";
import type { Gym } from "@/settings";
import { Icon } from "@/ui";
import type { IconName } from "@/ui";
import { waterGoal } from "@/water-goal";

const START: Gym = { weight: 72, height: 176, goal: "Build Muscle", experience: "Intermediate" };
export const LIMITS = { weight: { min: 40, max: 180 }, height: { min: 100, max: 250 } };

/** The body details being edited. Nothing is stored until the screen saves them. */
export const useGymForm = () => {
  const { gym, saveGym } = useSettings();
  const [form, setForm] = useState(gym ?? START);
  return {
    form,
    change: (part: Partial<Gym>) => setForm({ ...form, ...part }),
    save: (part: Partial<Gym> = {}) => saveGym({ ...form, ...part }),
    goal: waterGoal(form.weight),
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
