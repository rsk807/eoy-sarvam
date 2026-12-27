import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, TextInput, View } from "react-native";

import { CARD, TYPE, useGoBack } from "@/design";
import { LIMITS, StepButton, useGymForm } from "@/gym-form";
import { Fill, RollingNumber } from "@/motion";
import { Segmented } from "@/segmented";
import { EXPERIENCES, GOALS, useSettings } from "@/settings";
import { SetupPage, SetupTitle, StepHeader } from "@/setup";
import { Button, ErrorText } from "@/ui";
import { MAX_LITERS } from "@/water-goal";

/** The saved values are English in every language. Only what is shown changes. */
const GOAL_LABELS = {
  "Build Muscle": "setup.goalMuscle",
  "Lose Fat": "setup.goalFat",
  "Stay Active": "setup.goalActive",
} as const;
const EXPERIENCE_LABELS = {
  Beginner: "setup.beginner",
  Intermediate: "setup.intermediate",
  Pro: "setup.pro",
} as const;

/** A step of setup. The profile opens it too, as /body, because a weight does not stay the same. */
export default function GymScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const goBack = useGoBack();
  const { onboarded } = useSettings();
  const { form, change, save, goal } = useGymForm();
  const [height, setHeight] = useState(String(form.height));
  const [tried, setTried] = useState(false);
  const heightOk = Number(height) >= LIMITS.height.min && Number(height) <= LIMITS.height.max;
  const next = () => router.navigate("/setup/family");

  const finish = () => {
    setTried(true);
    if (heightOk) {
      save({ height: Number(height) });
      if (onboarded) {
        goBack();
      } else {
        next();
      }
    }
  };

  return (
    <SetupPage>
      <StepHeader step={onboarded ? undefined : 3} onBack={goBack} onSkip={onboarded ? undefined : next} />
      <SetupTitle
        title={t(onboarded ? "profile.body" : "setup.gymTitle")}
        text={t(onboarded ? "profile.bodyNote" : "setup.gymNote")}
      />

      <View className="gap-3">
        <View className={`flex-row items-center justify-between gap-4 p-5 ${CARD}`}>
          <View className="gap-1">
            <Text className={`text-ink-soft ${TYPE.note}`}>{t("setup.weight")}</Text>
            <View className="flex-row items-end gap-1" accessibilityLiveRegion="polite">
              <RollingNumber value={form.weight} size={44} className="font-code text-ink" />
              <Text className={`pb-2 text-ink-soft ${TYPE.body}`}>{t("units.kg")}</Text>
            </View>
            <View className="mt-2 flex-row gap-3">
              <StepButton
                icon="minus"
                label={t("setup.lessWeight")}
                disabled={form.weight <= LIMITS.weight.min}
                onPress={() => change({ weight: form.weight - 1 })}
              />
              <StepButton
                icon="plus"
                label={t("setup.moreWeight")}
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
            <Text className="font-strong text-[15px] leading-[22px] text-health">
              {t("setup.litersADay", { liters: goal.liters })}
            </Text>
          </View>
        </View>

        <View className="min-h-[52px] flex-row items-center gap-3 rounded-2xl border border-line-deep bg-card px-4">
          <Text className={`flex-1 text-ink ${TYPE.body}`}>{t("setup.height")}</Text>
          <TextInput
            value={height}
            onChangeText={(text) => setHeight(text.replaceAll(/\D/g, ""))}
            keyboardType="number-pad"
            maxLength={3}
            selectTextOnFocus
            accessibilityLabel={t("setup.heightLabel")}
            className="h-12 w-16 p-0 text-right font-body text-[16px] text-ink"
          />
          <Text className={`text-ink-soft ${TYPE.body}`}>{t("units.cm")}</Text>
        </View>
        {tried && !heightOk ? <ErrorText>{t("setup.heightRange", LIMITS.height)}</ErrorText> : null}

        <Text className="pt-2 font-title text-[18px] leading-6 text-ink">{t("setup.goal")}</Text>
        <Segmented
          label={t("setup.goal")}
          options={GOALS.map((id) => ({ id, label: t(GOAL_LABELS[id]) }))}
          value={form.goal}
          onChange={(item) => change({ goal: item })}
        />
        <Text className="pt-2 font-title text-[18px] leading-6 text-ink">{t("setup.experience")}</Text>
        <Segmented
          label={t("setup.experience")}
          options={EXPERIENCES.map((id) => ({ id, label: t(EXPERIENCE_LABELS[id]) }))}
          value={form.experience}
          onChange={(item) => change({ experience: item })}
        />
      </View>

      <View className="pb-2 pt-1">
        <Button title={t(onboarded ? "profile.saveBody" : "common.continue")} onPress={finish} />
      </View>
    </SetupPage>
  );
}
