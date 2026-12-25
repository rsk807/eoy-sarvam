import { Text, View } from "react-native";

import { Page, PageHeader, useGoBack } from "@/design";
import { FlatButton, HeaderButton } from "@/flat-button";
import { Choices, LIMITS, StepButton, useGymForm } from "@/gym-form";
import { EXPERIENCES, GOALS } from "@/settings";
import type { Gym } from "@/settings";
import { Icon } from "@/ui";
import { litersText, useWater } from "@/water";

const GOAL_NOTES: Record<Gym["goal"], string> = {
  "Build Muscle": "Focus on pushups, squats, and compound sets",
  "Lose Fat": "Longer plank holds and cardio intervals",
  "Stay Active": "Quick bodyweight bursts and mobility breaks",
};

const LABEL = "font-strong text-[12px] uppercase leading-4 tracking-[0.6px] text-ink-soft";

function Stepper({
  label,
  unit,
  value,
  limits,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  limits: { min: number; max: number };
  onChange: (value: number) => void;
}) {
  const name = label.toLowerCase();
  return (
    <View className="flex-1 rounded-2xl border border-line bg-card p-4">
      <Text className="font-note text-[12px] leading-4 text-ink-soft">{label}</Text>
      <Text accessibilityLiveRegion="polite" className="mb-3 mt-2 font-code text-[24px] leading-8 text-ink">
        {value} {unit}
      </Text>
      <View className="flex-row gap-2">
        <StepButton
          icon="minus"
          className="h-9 flex-1"
          label={`Decrease ${name}`}
          disabled={value <= limits.min}
          onPress={() => onChange(value - 1)}
        />
        <StepButton
          icon="plus"
          className="h-9 flex-1"
          label={`Increase ${name}`}
          disabled={value >= limits.max}
          onPress={() => onChange(value + 1)}
        />
      </View>
    </View>
  );
}

export default function EditGymScreen() {
  const goBack = useGoBack();
  const { form, change, save, goal } = useGymForm();
  const ownTargetMl = useWater((water) => water.ownTargetMl);
  const finish = () => {
    save();
    goBack();
  };

  return (
    <Page
      gap={20}
      footer={
        <View className="pb-2">
          <FlatButton title="Save Changes" onPress={finish} />
        </View>
      }
    >
      <PageHeader
        title="Edit Gym & Hydration"
        centered
        right={<HeaderButton title="Save" onPress={finish} />}
      />

      <View className="flex-row gap-3">
        <Stepper
          label="Weight"
          unit="kg"
          value={form.weight}
          limits={LIMITS.weight}
          onChange={(weight) => change({ weight })}
        />
        <Stepper
          label="Height"
          unit="cm"
          value={form.height}
          limits={LIMITS.height}
          onChange={(height) => change({ height })}
        />
      </View>

      <View className="flex-row items-center gap-3 rounded-2xl border border-health/30 bg-health-soft px-4 py-3">
        <Icon name="droplet" color="#0D9488" filled />
        <Text className="flex-1 font-strong text-[12px] leading-4 text-ink">
          {ownTargetMl === undefined
            ? `Daily water goal updates to ${goal.liters}L (${goal.glasses} glasses)`
            : `Your own water goal of ${litersText(ownTargetMl)} stays the same`}
        </Text>
      </View>

      <Choices
        label="Fitness Goal"
        labelClass={LABEL}
        className="gap-2.5"
        items={GOALS}
        value={form.goal}
        onChange={(item) => change({ goal: item })}
        itemClass={(checked) =>
          `flex-row items-center justify-between gap-3 rounded-2xl bg-card ${checked ? "border-2 border-ink p-[13px]" : "border border-line p-3.5"}`
        }
      >
        {(item, checked) => (
          <>
            <View className="flex-1">
              <Text className="font-strong text-[14px] leading-5 text-ink">{item}</Text>
              <Text className="font-body text-[12px] leading-4 text-ink-soft">{GOAL_NOTES[item]}</Text>
            </View>
            <View
              className={`h-5 w-5 rounded-full ${checked ? "border-4 border-ink bg-card" : "border border-line bg-canvas"}`}
            />
          </>
        )}
      </Choices>

      <Choices
        label="Experience Level"
        labelClass={LABEL}
        className="gap-2.5"
        row
        items={EXPERIENCES}
        value={form.experience}
        onChange={(item) => change({ experience: item })}
        itemClass={(checked) =>
          `min-h-[38px] flex-1 items-center justify-center rounded-xl border ${checked ? "border-ink bg-ink" : "border-line bg-card"}`
        }
      >
        {(item, checked) => (
          <Text
            className={`text-[12px] leading-4 ${checked ? "font-strong text-white" : "font-note text-ink-soft"}`}
          >
            {item}
          </Text>
        )}
      </Choices>
    </Page>
  );
}
