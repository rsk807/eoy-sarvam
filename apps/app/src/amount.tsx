import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { TYPE } from "@/design";
import { ErrorText } from "@/ui";

/** Picks a number from a few common ones, or takes one they type. */
export function Amount({
  label,
  unit,
  options,
  value,
  limits,
  rangeText,
  onChange,
}: {
  label: string;
  unit: string;
  options: ReadonlyArray<{ value: number; label: string }>;
  value: number;
  limits: { min: number; max: number };
  /** Shown when the typed number is outside the limits. */
  rangeText: string;
  onChange: (value: number) => void;
}) {
  /** What they are typing, which can be no valid number yet. */
  const [typed, setTyped] = useState<string>();
  const [typing, setTyping] = useState(false);
  const fits = (number: number) => number >= limits.min && number <= limits.max;
  const change = (text: string) => {
    const digits = text.replaceAll(/\D/g, "");
    setTyped(digits);
    if (fits(Number(digits))) {
      onChange(Number(digits));
    }
  };
  return (
    <View className="gap-3">
      <View accessibilityRole="radiogroup" accessibilityLabel={label} className="flex-row flex-wrap gap-1.5">
        {options.map((option) => {
          const chosen = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              onPress={() => {
                setTyped(undefined);
                onChange(option.value);
              }}
              className={`min-h-12 min-w-12 items-center justify-center rounded-full px-2.5 active:opacity-70 ${chosen ? "bg-ink" : "bg-sand"}`}
            >
              <Text className={`font-label text-[15px] leading-5 ${chosen ? "text-on-ink" : "text-ink"}`}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View className="min-h-[52px] flex-row items-center gap-3 rounded-2xl border border-line-deep bg-card px-4">
        <Text className={`flex-1 text-ink ${TYPE.body}`}>{label}</Text>
        <TextInput
          value={typed ?? String(value)}
          onChangeText={change}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          keyboardType="number-pad"
          maxLength={String(limits.max).length}
          selectTextOnFocus
          accessibilityLabel={`${label}, ${unit}`}
          className="h-12 w-16 p-0 text-right font-body text-[16px] text-ink"
        />
        <Text className={`text-ink-soft ${TYPE.body}`}>{unit}</Text>
      </View>
      {typed !== undefined && !typing && !fits(Number(typed)) ? <ErrorText>{rangeText}</ErrorText> : null}
    </View>
  );
}
