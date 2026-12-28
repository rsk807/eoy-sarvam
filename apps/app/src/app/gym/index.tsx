import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { ask } from "@/ask";
import { CoinPill } from "@/coins";
import { BackButton, CARD, TYPE, useGoBack } from "@/design";
import { useEndGym, useGym, useGymClock, useStartGym, useTargetMinutes } from "@/gym";
import { FriendlyError, messageOf, useReward } from "@/me";
import { QueryGate } from "@/me-gate";
import { ScenePage } from "@/scene";
import { useSettings } from "@/settings";
import type { GymStatus } from "@/settings";
import { countdownText } from "@/time";
import { Button, COINS, ErrorText, Icon, Ring, SafeArea } from "@/ui";
import { WorkoutGuide, WorkoutIdeas, useIdeas } from "@/workout-ideas";

const COIN = COINS.strength;

function Page({ points, children, footer }: { points: number; children: ReactNode; footer: ReactNode }) {
  const reward = useReward();
  const goBack = useGoBack();
  return (
    <ScenePage
      header={
        <View className="flex-row items-center justify-between">
          <BackButton onPress={goBack} />
          <CoinPill currency="strength" points={reward(points)} capped />
        </View>
      }
      footer={footer}
    >
      {children}
    </ScenePage>
  );
}

/** Before a workout, after today's was paid, and after one that ran for too long. */
function Ready({ status, paid, over }: { status: GymStatus; paid: boolean; over: boolean }) {
  const { t } = useTranslation();
  const start = useStartGym();
  const ideas = useIdeas();
  const saveWorkout = useSettings((settings) => settings.saveWorkout);
  const target = useTargetMinutes();
  const { reward, minMinutes, maxMinutes } = status;
  const error = start.error;
  return (
    <Page
      points={paid ? 0 : reward}
      footer={
        <>
          {paid ? null : (
            <View className={`mb-1 flex-row items-center gap-3.5 px-4 py-3.5 ${CARD}`}>
              <Icon name="house" size={22} color={COIN.color} />
              <View className="flex-1">
                <Text className="font-strong text-[15px] leading-[22px] text-ink">{t("gym.home")}</Text>
                <Text className={`text-ink-soft ${TYPE.note}`}>{t("gym.homeNote")}</Text>
              </View>
            </View>
          )}
          {error ? (
            <ErrorText>
              {error instanceof FriendlyError ? messageOf(error, t) : t("gym.startFailed")}
            </ErrorText>
          ) : null}
          <Button
            title={t(error ? "common.tryAgain" : "gym.start")}
            busy={start.isPending}
            disabled={paid}
            onPress={() => {
              saveWorkout({ ids: ideas.ids, sets: {} });
              start.mutate();
            }}
          />
        </>
      }
    >
      <View className="items-center gap-3">
        <View className={`h-24 w-24 items-center justify-center rounded-[28px] ${COIN.soft}`}>
          <Icon name={COIN.icon} size={44} color={COIN.color} />
        </View>
        <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
          {t(paid ? "gym.paidTitle" : over ? "gym.overTitle" : "gym.ready")}
        </Text>
        <Text className={`max-w-[300px] text-center text-scene-soft ${TYPE.body}`}>
          {paid
            ? t("gym.tomorrow")
            : over
              ? t("gym.overText", { hours: maxMinutes / 60 })
              : t("gym.aim", { target, minimum: minMinutes })}
        </Text>
      </View>
      {paid ? null : (
        <View className="mt-6">
          <WorkoutIdeas {...ideas} />
        </View>
      )}
    </Page>
  );
}

function Running({
  reward,
  id,
  seconds,
  secondsLeft,
}: {
  reward: number;
  id: string;
  seconds: number;
  secondsLeft: number;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const end = useEndGym();
  const target = useTargetMinutes();
  const enough = secondsLeft === 0;
  const confirmEnd = () =>
    ask({
      title: t("gym.endTitle"),
      text: t("gym.endText"),
      stay: t("gym.keepGoing"),
      go: t("gym.endNow"),
      onGo: () => end.mutate(id),
      pose: { holds: "dumbbell" },
    });
  return (
    <Page
      points={reward}
      footer={
        <>
          <View className="flex-row items-center justify-center gap-2 pb-1">
            <Icon name="photo" size={16} />
            <Text className={`shrink text-scene-soft ${TYPE.note}`}>{t("gym.proofNote")}</Text>
          </View>
          {end.isError ? <ErrorText>{messageOf(end.error, t)}</ErrorText> : null}
          <Button
            title={t("gym.finish")}
            disabled={!enough || end.isPending}
            onPress={() => router.navigate("/gym/prove")}
          />
          <Button title={t("gym.end")} kind="secondary" busy={end.isPending} onPress={confirmEnd} />
        </>
      }
    >
      <View className="gap-4">
        <WorkoutGuide />
        <View className="flex-row items-center gap-4">
          <Ring size={116} width={8} progress={seconds / (target * 60)} color={COIN.color}>
            <Text
              maxFontSizeMultiplier={1.1}
              className={`font-code tracking-[-1px] text-ink ${seconds < 3600 ? "text-[26px] leading-[32px]" : "text-[20px] leading-[26px]"}`}
            >
              {countdownText(seconds)}
            </Text>
            <Text maxFontSizeMultiplier={1.1} className={`text-scene-soft ${TYPE.label}`}>
              {t("gym.ofTarget", { target })}
            </Text>
          </Ring>
          <View className="flex-1 gap-1">
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              adjustsFontSizeToFit
              className={`text-ink ${TYPE.headline}`}
            >
              {t(enough ? "gym.enough" : "gym.keepGoing")}
            </Text>
            <Text className={`text-scene-soft ${TYPE.note}`} style={{ fontVariant: ["tabular-nums"] }}>
              {enough ? t("gym.finishNow") : t("gym.finishIn", { time: countdownText(secondsLeft) })}{" "}
              {t("gym.runsLocked")}
            </Text>
          </View>
        </View>
      </View>
    </Page>
  );
}

function Session({ status }: { status: GymStatus }) {
  const { seconds, secondsLeft, paidToday, running, over } = useGymClock(status);
  return running && status.session ? (
    <Running reward={status.reward} id={status.session.id} seconds={seconds} secondsLeft={secondsLeft} />
  ) : (
    <Ready status={status} paid={paidToday} over={over} />
  );
}

export default function GymScreen() {
  const goBack = useGoBack();
  const gym = useGym();
  if (gym.data) {
    return <Session status={gym.data} />;
  }
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="px-5 py-3">
        <BackButton onPress={goBack} />
      </View>
      <QueryGate query={gym}>{() => null}</QueryGate>
    </SafeArea>
  );
}
