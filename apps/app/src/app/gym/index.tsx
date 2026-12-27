import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Text, View } from "react-native";

import { CoinPill } from "@/coins";
import { BackButton, CARD, TYPE, useGoBack } from "@/design";
import { useEndGym, useGym, useGymClock, useStartGym, useTargetMinutes } from "@/gym";
import { FriendlyError, messageOf } from "@/me";
import { QueryGate } from "@/me-gate";
import { ScenePage } from "@/scene";
import type { GymStatus } from "@/settings";
import { countdownText } from "@/time";
import { Button, COINS, ErrorText, Icon, Ring, SafeArea } from "@/ui";

const COIN = COINS.strength;

function Page({ points, children, footer }: { points: number; children: ReactNode; footer: ReactNode }) {
  const goBack = useGoBack();
  return (
    <ScenePage
      header={
        <View className="flex-row items-center justify-between">
          <BackButton onPress={goBack} />
          <CoinPill currency="strength" points={points} capped />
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
            onPress={() => start.mutate()}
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
    Alert.alert(t("gym.endTitle"), t("gym.endText"), [
      { text: t("gym.keepGoing"), style: "cancel" },
      { text: t("gym.endNow"), style: "destructive", onPress: () => end.mutate(id) },
    ]);
  return (
    <Page
      points={reward}
      footer={
        <>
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
      <View className="items-center gap-8">
        <Ring size={248} width={12} progress={seconds / (target * 60)} color={COIN.color}>
          <Text
            maxFontSizeMultiplier={1.1}
            className={`font-code tracking-[-2px] text-ink ${seconds < 3600 ? "text-[52px] leading-[64px]" : "text-[40px] leading-[52px]"}`}
          >
            {countdownText(seconds)}
          </Text>
          <Text className={`text-scene-soft ${TYPE.body}`}>{t("gym.ofTarget", { target })}</Text>
        </Ring>
        <View className="items-center gap-1">
          <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
            {t(enough ? "gym.enough" : "gym.keepGoing")}
          </Text>
          <Text
            className={`max-w-[320px] text-center text-scene-soft ${TYPE.body}`}
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {enough ? t("gym.finishNow") : t("gym.finishIn", { time: countdownText(secondsLeft) })}
            {"\n"}
            {t("gym.runsLocked")}
          </Text>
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
