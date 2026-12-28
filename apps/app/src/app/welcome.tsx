import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import { useRouter } from "expo-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { AppTile } from "@/app-logos";
import { CAT_RATIO, Cat } from "@/cat";
import type { Pose } from "@/cat";
import type { ColorName } from "@/colors";
import { Confetti } from "@/confetti";
import { AppLanguageSheet } from "@/language-sheet";
import { LANGUAGES } from "@/languages";
import type { Currency } from "@/me";
import { Pop } from "@/motion";
import { CALL_REWARD, GYM_REWARD, READING_REWARD, WATER_REWARD } from "@/rewards";
import { Scene } from "@/scene";
import { APPS, useLanguage } from "@/settings";
import { SpeechBubble } from "@/speech-bubble";
import { Button, Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

type Task = {
  id: NonNullable<Pose["holds"]>;
  title: "quickAdd.water" | "quickAdd.read" | "quickAdd.gym" | "quickAdd.family";
  icon: IconName;
  currency: Currency & ColorName;
  points: number;
};
const TASKS: Array<Task> = [
  { id: "glass", title: "quickAdd.water", icon: "droplet", currency: "health", points: WATER_REWARD },
  { id: "book", title: "quickAdd.read", icon: "book-open", currency: "mind", points: READING_REWARD },
  { id: "dumbbell", title: "quickAdd.gym", icon: "dumbbell", currency: "strength", points: GYM_REWARD },
  { id: "phone", title: "quickAdd.family", icon: "phone", currency: "charisma", points: CALL_REWARD },
];

const STEPS = ["hello", "which", "locked", "earn", "paid", "double", "deal", "shield"] as const;
type Step = (typeof STEPS)[number];
const POSES: Record<Step, Pose> = {
  hello: { arm: "wave" },
  which: { tilt: -5 },
  locked: { eyes: "happy", smile: false, arm: "down", tilt: 4 },
  earn: {},
  paid: { eyes: "happy" },
  double: { eyes: "wink", tilt: -6 },
  deal: { arm: "stop" },
  shield: { eyes: "happy", arm: "slap" },
};

function Chip({
  title,
  icon,
  color,
  onPress,
}: {
  title: string;
  icon: IconName;
  color: ColorName;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[52px] shrink grow basis-[45%] flex-row items-center justify-center gap-2 rounded-[26px] border border-line-deep bg-card px-3 py-1 active:opacity-70"
    >
      <Icon name={icon} color={color} />
      <Text className="shrink font-label text-[15px] leading-5 text-ink">{title}</Text>
    </Pressable>
  );
}

/** The cat says hello and explains the app, one answer at a time. */
export default function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const language = useLanguage();
  const screen = useWindowDimensions();
  const [picking, setPicking] = useState(false);
  const [step, setStep] = useState<Step>("hello");
  const [app, setApp] = useState<string>(APPS[0].name);
  const [task, setTask] = useState<Task>();

  const next = () => setStep((now) => STEPS[STEPS.indexOf(now) + 1] ?? now);
  const signUp = () => router.navigate("/handle");
  const slap = () => {
    void notificationAsync(NotificationFeedbackType.Success);
    next();
  };

  const words: Record<Step, string> = {
    hello: t("meet.hello"),
    which: t("meet.which"),
    locked: t("meet.locked", { app }),
    earn: t("meet.earn"),
    paid: task ? t("meet.paid", { points: task.points, coin: t(`coins.${task.currency}`) }) : "",
    double: t("meet.double"),
    deal: t("meet.deal"),
    shield: t("meet.shield"),
  };
  const answers: Record<Step, ReactNode> = {
    hello: <Button title={t("meet.hi")} onPress={next} />,
    which: (
      <View className="flex-row justify-center gap-6">
        {APPS.map(({ id, name }) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            onPress={() => {
              setApp(name);
              next();
            }}
            className="items-center gap-2 active:opacity-70"
          >
            <AppTile id={id} size={64} />
            <Text className="font-label text-[13px] leading-[18px] text-ink">{name}</Text>
          </Pressable>
        ))}
      </View>
    ),
    locked: <Button title={t("meet.howIn")} onPress={next} />,
    earn: (
      <View className="flex-row flex-wrap justify-center gap-2">
        {TASKS.map((choice) => (
          <Chip
            key={choice.id}
            title={t(choice.title)}
            icon={choice.icon}
            color={choice.currency}
            onPress={() => {
              setTask(choice);
              next();
            }}
          />
        ))}
      </View>
    ),
    paid: <Button title={t("meet.goodDeal")} onPress={next} />,
    double: (
      <View className="gap-2">
        <Button title={t("meet.fair")} onPress={next} />
        <Button title={t("meet.mean")} kind="secondary" onPress={next} />
      </View>
    ),
    deal: <Button title={t("meet.tapPaw")} kind="quiet" onPress={slap} />,
    shield: <Button title={t("meet.setUp")} onPress={signUp} />,
  };

  const width = Math.min(screen.width * 0.82, (screen.height * 0.38) / CAT_RATIO);
  return (
    <View className="flex-1 bg-canvas">
      <Scene />
      <SafeArea edges={["top"]} className="flex-1">
        <View className="flex-row items-center justify-between px-5 pt-4">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t("language.choose")}, ${LANGUAGES[language].name}`}
            onPress={() => setPicking(true)}
            className="min-h-[48px] flex-row items-center gap-2 rounded-full border border-line bg-card px-4 active:opacity-70"
          >
            <Icon name="languages" size={18} />
            <Text className="font-strong text-[14px] leading-6 text-ink">{LANGUAGES[language].name}</Text>
          </Pressable>
          <Button title={t("common.skip")} kind="quiet" onPress={signUp} />
        </View>
        <View className="flex-1 items-center justify-end gap-5">
          <View className="w-full px-6">
            <SpeechBubble>{words[step]}</SpeechBubble>
          </View>
          {/* The button below says the same, so a screen reader needs only that one. */}
          <Pressable accessible={false} disabled={step !== "deal"} onPress={slap}>
            <Cat
              width={width}
              hops={STEPS.indexOf(step)}
              {...POSES[step]}
              holds={step === "paid" ? task?.id : undefined}
            />
          </Pressable>
          {step === "shield" ? <Confetti /> : null}
        </View>
      </SafeArea>
      <SafeArea edges={["bottom"]} className="rounded-t-[28px] bg-card">
        <View className="min-h-[172px] justify-center px-5 py-6">
          <Pop key={step}>{answers[step]}</Pop>
        </View>
      </SafeArea>
      {picking ? <AppLanguageSheet onClose={() => setPicking(false)} /> : null}
    </View>
  );
}
