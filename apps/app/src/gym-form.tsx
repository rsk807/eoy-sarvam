import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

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
  className,
}: {
  icon: IconName;
  label: string;
  disabled: boolean;
  onPress: () => void;
  /** Its size. */
  className: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      className={`items-center justify-center rounded-full border border-line bg-sand active:opacity-70 ${className} ${disabled ? "opacity-50" : ""}`}
    >
      <Icon name={icon} size={18} />
    </Pressable>
  );
}

/** A labelled group where one option is chosen. Each screen gives the options its own look. */
export function Choices<Item extends string>({
  label,
  labelClass,
  className,
  row = false,
  items,
  value,
  onChange,
  itemClass,
  children,
}: {
  label: string;
  labelClass: string;
  className: string;
  /** Puts the options next to each other. */
  row?: boolean;
  items: ReadonlyArray<Item>;
  value: Item;
  onChange: (item: Item) => void;
  itemClass: (checked: boolean) => string;
  children: (item: Item, checked: boolean) => ReactNode;
}) {
  const options = items.map((item) => (
    <Pressable
      key={item}
      accessibilityRole="radio"
      accessibilityLabel={item}
      accessibilityState={{ checked: item === value }}
      hitSlop={row ? { top: 5, bottom: 5 } : undefined}
      onPress={() => onChange(item)}
      className={itemClass(item === value)}
    >
      {children(item, item === value)}
    </Pressable>
  ));
  return (
    <View className={className} accessibilityRole="radiogroup">
      <Text className={labelClass}>{label}</Text>
      {row ? <View className="flex-row gap-2">{options}</View> : options}
    </View>
  );
}
