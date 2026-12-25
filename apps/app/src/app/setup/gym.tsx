import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { RAISED, TYPE } from "@/design";
import { EXPERIENCES, GOALS, useSettings } from "@/settings";
import type { Gym } from "@/settings";
import { SetupPage, SetupTitle, StepHeader } from "@/setup";
import { Button, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";
import { waterGoal } from "@/water-goal";

const START: Gym = { weight: 72, height: 176, goal: "Build Muscle", experience: "Intermediate" };
const WEIGHT = { min: 40, max: 180 };
const HEIGHT = { min: 100, max: 250 };

function StepButton({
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
      hitSlop={8}
      onPress={onPress}
      className={`h-8 w-8 items-center justify-center rounded-full border border-line bg-sand active:opacity-70 ${disabled ? "opacity-50" : ""}`}
    >
      <Icon name={icon} size={18} />
    </Pressable>
  );
}

export default function GymScreen() {
  const router = useRouter();
  const { gym, saveGym } = useSettings();
  const [form, setForm] = useState(gym ?? START);
  const [height, setHeight] = useState(String(form.height));
  const [tried, setTried] = useState(false);
  const goal = waterGoal(form.weight);
  const heightOk = Number(height) >= HEIGHT.min && Number(height) <= HEIGHT.max;
  const change = (part: Partial<Gym>) => setForm({ ...form, ...part });
  const next = () => router.push("/setup/family");

  const save = () => {
    setTried(true);
    if (heightOk) {
      saveGym({ ...form, height: Number(height) });
      next();
    }
  };

  return (
    <SetupPage>
      <StepHeader step={3} onBack={() => router.back()} onSkip={next} />
      <SetupTitle
        title="Tune your Health & Gym"
        text="Used to calculate your daily water target and tailor gym suggestions."
      />

      <View className="gap-3">
        <View className="flex-row gap-3">
          <View className={`flex-1 gap-1 p-3 ${RAISED}`}>
            <Text className={`text-ink-soft ${TYPE.label}`}>Weight</Text>
            <View className="flex-row items-center justify-between">
              <StepButton
                icon="minus"
                label="Decrease weight"
                disabled={form.weight <= WEIGHT.min}
                onPress={() => change({ weight: form.weight - 1 })}
              />
              <View className="flex-row items-baseline gap-1" accessibilityLiveRegion="polite">
                <Text className={`text-ink ${TYPE.headline}`} style={{ fontVariant: ["tabular-nums"] }}>
                  {form.weight}
                </Text>
                <Text className={`text-ink-soft ${TYPE.note}`}>kg</Text>
              </View>
              <StepButton
                icon="plus"
                label="Increase weight"
                disabled={form.weight >= WEIGHT.max}
                onPress={() => change({ weight: form.weight + 1 })}
              />
            </View>
          </View>
          <View className={`flex-1 gap-1 p-3 ${RAISED}`}>
            <Text className={`text-ink-soft ${TYPE.label}`}>Height</Text>
            <View className="h-8 flex-row items-center gap-1">
              <TextInput
                value={height}
                onChangeText={(text) => setHeight(text.replaceAll(/\D/g, ""))}
                keyboardType="number-pad"
                maxLength={3}
                selectTextOnFocus
                accessibilityLabel="Height in centimetres"
                className="h-12 w-[68px] p-0 font-headline text-[24px] text-ink"
              />
              <Text className={`text-ink-soft ${TYPE.note}`}>cm</Text>
            </View>
          </View>
        </View>
        {tried && !heightOk ? (
          <ErrorText>{`Enter a height from ${HEIGHT.min} to ${HEIGHT.max} cm.`}</ErrorText>
        ) : null}

        <View className="flex-row items-center gap-2 rounded-full border border-health bg-health-soft px-4 py-2">
          <Icon name="droplet" size={18} color="#0D9488" />
          <Text className={`text-ink ${TYPE.label}`} style={{ fontVariant: ["tabular-nums"] }}>
            Daily water goal: {goal.liters}L ({goal.glasses} glasses)
          </Text>
        </View>

        <View className="gap-2 pt-1" accessibilityRole="radiogroup">
          <Text className={`text-ink-soft ${TYPE.label}`}>Fitness Goal</Text>
          {GOALS.map((item) => {
            const checked = item === form.goal;
            return (
              <Pressable
                key={item}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                onPress={() => change({ goal: item })}
                className={`min-h-[50px] flex-row items-center justify-between rounded-[20px] border-2 bg-card px-4 py-3 ${checked ? "border-ink" : "border-line"}`}
              >
                <Text className={`text-ink ${TYPE.title}`}>{item}</Text>
                <View
                  className={`h-[18px] w-[18px] items-center justify-center rounded-full border-2 ${checked ? "border-ink" : "border-line"}`}
                >
                  {checked ? <View className="h-2.5 w-2.5 rounded-full bg-ink" /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View className="gap-2 pt-1" accessibilityRole="radiogroup">
          <Text className={`text-ink-soft ${TYPE.label}`}>Experience</Text>
          <View className="flex-row gap-2">
            {EXPERIENCES.map((item) => {
              const checked = item === form.experience;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="radio"
                  accessibilityState={{ checked }}
                  hitSlop={2}
                  onPress={() => change({ experience: item })}
                  className={`min-h-[44px] flex-1 items-center justify-center rounded-full border-2 ${checked ? "border-ink bg-ink" : "border-line bg-card"}`}
                >
                  <Text className={`${checked ? "text-white" : "text-ink"} ${TYPE.label}`}>{item}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <View className="pb-2 pt-1">
        <Button title="Continue" onPress={save} />
      </View>
    </SetupPage>
  );
}
