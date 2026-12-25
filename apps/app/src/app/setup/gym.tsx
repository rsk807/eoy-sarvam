import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";

import { RAISED, TYPE, useGoBack } from "@/design";
import { Choices, LIMITS, StepButton, useGymForm } from "@/gym-form";
import { EXPERIENCES, GOALS } from "@/settings";
import { SetupPage, SetupTitle, StepHeader } from "@/setup";
import { Button, ErrorText, Icon } from "@/ui";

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
                className="h-8 w-8"
                label="Decrease weight"
                disabled={form.weight <= LIMITS.weight.min}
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
                className="h-8 w-8"
                label="Increase weight"
                disabled={form.weight >= LIMITS.weight.max}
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
          <ErrorText>{`Enter a height from ${LIMITS.height.min} to ${LIMITS.height.max} cm.`}</ErrorText>
        ) : null}

        <View className="flex-row items-center gap-2 rounded-full border border-health bg-health-soft px-4 py-2">
          <Icon name="droplet" size={18} color="#0D9488" />
          <Text className={`text-ink ${TYPE.label}`} style={{ fontVariant: ["tabular-nums"] }}>
            Daily water goal: {goal.liters}L ({goal.glasses} glasses)
          </Text>
        </View>

        <Choices
          label="Fitness Goal"
          labelClass={`text-ink-soft ${TYPE.label}`}
          className="gap-2 pt-1"
          items={GOALS}
          value={form.goal}
          onChange={(item) => change({ goal: item })}
          itemClass={(checked) =>
            `min-h-[50px] flex-row items-center justify-between rounded-[20px] border-2 bg-card px-4 py-3 ${checked ? "border-ink" : "border-line"}`
          }
        >
          {(item, checked) => (
            <>
              <Text className={`text-ink ${TYPE.title}`}>{item}</Text>
              <View
                className={`h-[18px] w-[18px] items-center justify-center rounded-full border-2 ${checked ? "border-ink" : "border-line"}`}
              >
                {checked ? <View className="h-2.5 w-2.5 rounded-full bg-ink" /> : null}
              </View>
            </>
          )}
        </Choices>

        <Choices
          label="Experience"
          labelClass={`text-ink-soft ${TYPE.label}`}
          className="gap-2 pt-1"
          row
          items={EXPERIENCES}
          value={form.experience}
          onChange={(item) => change({ experience: item })}
          itemClass={(checked) =>
            `min-h-[44px] flex-1 items-center justify-center rounded-full border-2 ${checked ? "border-ink bg-ink" : "border-line bg-card"}`
          }
        >
          {(item, checked) => (
            <Text className={`${checked ? "text-white" : "text-ink"} ${TYPE.label}`}>{item}</Text>
          )}
        </Choices>
      </View>

      <View className="pb-2 pt-1">
        <Button title="Continue" onPress={finish} />
      </View>
    </SetupPage>
  );
}
