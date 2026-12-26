import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";

import { CARD, TYPE, useGoBack } from "@/design";
import { LIMITS, StepButton, useGymForm } from "@/gym-form";
import { Fill, RollingNumber } from "@/motion";
import { Segmented } from "@/segmented";
import { EXPERIENCES, GOALS } from "@/settings";
import { SetupPage, SetupTitle, StepHeader } from "@/setup";
import { Button, ErrorText } from "@/ui";
import { MAX_LITERS } from "@/water-goal";

const GOAL_CHOICES = GOALS.map((goal) => ({ id: goal, label: goal }));
const EXPERIENCE_CHOICES = EXPERIENCES.map((experience) => ({ id: experience, label: experience }));

export default function GymScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const { form, change, save, goal } = useGymForm();
  const [height, setHeight] = useState(String(form.height));
  const [tried, setTried] = useState(false);
  const heightOk = Number(height) >= LIMITS.height.min && Number(height) <= LIMITS.height.max;
  const next = () => router.navigate("/setup/family");

  const finish = () => {
    setTried(true);
    if (heightOk) {
      save({ height: Number(height) });
      next();
    }
  };

  return (
    <SetupPage>
      <StepHeader step={3} onBack={goBack} onSkip={next} />
      <SetupTitle title="Set your water and gym" text="Your weight sets how much water to drink" />

      <View className="gap-3">
        <View className={`flex-row items-center justify-between gap-4 p-5 ${CARD}`}>
          <View className="gap-1">
            <Text className={`text-ink-soft ${TYPE.note}`}>Weight</Text>
            <View className="flex-row items-end gap-1" accessibilityLiveRegion="polite">
              <RollingNumber value={form.weight} size={44} className="font-code text-ink" />
              <Text className={`pb-2 text-ink-soft ${TYPE.body}`}>kg</Text>
            </View>
            <View className="mt-2 flex-row gap-3">
              <StepButton
                icon="minus"
                label="Decrease weight"
                disabled={form.weight <= LIMITS.weight.min}
                onPress={() => change({ weight: form.weight - 1 })}
              />
              <StepButton
                icon="plus"
                label="Increase weight"
                disabled={form.weight >= LIMITS.weight.max}
                onPress={() => change({ weight: form.weight + 1 })}
              />
            </View>
          </View>
          <View className="items-center gap-2">
            <View
              accessible={false}
              className="h-[136px] w-[72px] overflow-hidden rounded-[20px] border-[3px] border-ink"
            >
              <Fill value={Number(goal.liters) / MAX_LITERS} color="bg-health" upright />
            </View>
            <Text className="font-strong text-[15px] leading-[22px] text-health">{goal.liters} L a day</Text>
          </View>
        </View>

        <View className="min-h-[52px] flex-row items-center gap-3 rounded-2xl border border-line-deep bg-card px-4">
          <Text className={`flex-1 text-ink ${TYPE.body}`}>Height</Text>
          <TextInput
            value={height}
            onChangeText={(text) => setHeight(text.replaceAll(/\D/g, ""))}
            keyboardType="number-pad"
            maxLength={3}
            selectTextOnFocus
            accessibilityLabel="Height in centimetres"
            className="h-12 w-16 p-0 text-right font-body text-[16px] text-ink"
          />
          <Text className={`text-ink-soft ${TYPE.body}`}>cm</Text>
        </View>
        {tried && !heightOk ? (
          <ErrorText>{`Enter a height from ${LIMITS.height.min} to ${LIMITS.height.max} cm.`}</ErrorText>
        ) : null}

        <Text className="pt-2 font-title text-[18px] leading-6 text-ink">Goal</Text>
        <Segmented
          label="Goal"
          options={GOAL_CHOICES}
          value={form.goal}
          onChange={(item) => change({ goal: item })}
        />
        <Text className="pt-2 font-title text-[18px] leading-6 text-ink">Experience</Text>
        <Segmented
          label="Experience"
          options={EXPERIENCE_CHOICES}
          value={form.experience}
          onChange={(item) => change({ experience: item })}
        />
      </View>

      <View className="pb-2 pt-1">
        <Button title="Continue" onPress={finish} />
      </View>
    </SetupPage>
  );
}
