import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { FadeInUp } from "react-native-reanimated";

import { AppTile } from "@/app-logos";
import { useBlockedApp, useFocusClock } from "@/blocked-app";
import { TYPE } from "@/design";
import { messageOf, useEmergencyPass, useMe } from "@/me";
import type { Currency } from "@/me";
import { EASE, MotionView, Pop } from "@/motion";
import { READING_REWARD, WATER_REWARD } from "@/rewards";
import { ScenePage } from "@/scene";
import { APPS, lastBlocked, useSettings } from "@/settings";
import { Button, COINS, ErrorText, Icon } from "@/ui";
import { useDrink } from "@/water";

const LOCK_DROP = FadeInUp.duration(400).delay(500).easing(EASE);

function TaskChip({
  currency,
  title,
  reward,
  label,
  busy = false,
  onPress,
}: {
  currency: Currency;
  title: string;
  reward: string;
  label: string;
  busy?: boolean;
  onPress: () => void;
}) {
  const coin = COINS[currency];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      className={`min-h-[52px] flex-1 flex-row items-center gap-2 rounded-[20px] bg-card px-4 active:opacity-80 ${busy ? "opacity-50" : ""}`}
    >
      <Icon name={coin.icon} color={coin.color} />
      <Text className="flex-1 font-strong text-[15px] leading-5 text-ink">{title}</Text>
      <Text className={`${coin.text} ${TYPE.code}`}>{reward}</Text>
    </Pressable>
  );
}

/** The apps settle into place, and then the lock drops onto them. */
function LockedApps() {
  const unguarded = useSettings((settings) => settings.unguarded);
  return (
    <View className="items-center pb-5">
      <View className="flex-row gap-3">
        {APPS.filter(({ id }) => !unguarded.includes(id)).map(({ id }, index) => (
          <Pop key={id} order={index * 1.5}>
            <AppTile id={id} size={52} />
          </Pop>
        ))}
      </View>
      <View className="absolute bottom-0">
        <MotionView
          entering={LOCK_DROP}
          className="h-10 w-10 items-center justify-center rounded-full bg-ink"
        >
          <Icon name="lock" size={18} color="on-ink" />
        </MotionView>
      </View>
    </View>
  );
}

/** The blocker opens this screen with the name of the app it stopped. */
export default function BlockedScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const { guarded, pausedText, target } = useBlockedApp();
  const { data: me } = useMe();
  const clock = useFocusClock(me);
  const water = useDrink();
  const emergency = useEmergencyPass();

  useEffect(() => {
    if (target.package) {
      lastBlocked.set(target.package);
    }
  }, [target.package]);

  const heldBreak = useSettings((settings) => settings.heldBreak);
  if (heldBreak) {
    return <Redirect href={{ pathname: "/challenge/[id]", params: { id: heldBreak.id } }} />;
  }

  const problem = water.error ?? emergency.error;
  const waterDone = me !== undefined && me.water.glasses >= me.water.cap;
  const title = guarded === 0 ? t("blocking.noneLocked") : pausedText;

  return (
    <ScenePage
      header={
        <View className="flex-row items-center justify-between gap-3">
          <Text className="flex-1 font-strong text-[15px] leading-[22px] text-ink">
            {t(me?.agent.working ? "common.agentWorking" : "blocking.shieldOn")}
          </Text>
          {me ? (
            <View
              accessible
              accessibilityLabel={t("common.streak", { count: me.streak })}
              className="flex-row items-center gap-1"
            >
              <Icon name="flame" size={16} color="strength" />
              <Text className="font-code text-[15px] leading-5 text-ink">{me.streak}</Text>
            </View>
          ) : null}
        </View>
      }
      footer={
        <>
          {problem ? (
            <View className="rounded-2xl bg-card p-3">
              <ErrorText>{messageOf(problem, t)}</ErrorText>
            </View>
          ) : null}
          <View className="flex-row gap-2">
            <TaskChip
              currency="mind"
              title={t("blocking.read")}
              reward={`+${READING_REWARD}`}
              label={t("common.readFor", { points: READING_REWARD, coin: t("coins.mind") })}
              onPress={() => router.navigate("/read")}
            />
            <TaskChip
              currency="health"
              title={t("blocking.water")}
              reward={waterDone ? t("common.done") : `+${WATER_REWARD}`}
              label={t("blocking.drank")}
              busy={water.isPending}
              onPress={() => water.drink()}
            />
          </View>
          <Button
            title={t("blocking.buyTime")}
            onPress={() => router.navigate({ pathname: "/buy", params: target })}
          />
          <Button title={t("blocking.backToWork")} kind="secondary" onPress={() => router.replace("/")} />
          {me?.emergencyPass ? (
            <Button
              title={t("blocking.emergency")}
              kind="quiet"
              busy={emergency.isPending}
              onPress={() =>
                emergency.mutate(undefined, {
                  onSuccess: () =>
                    router.replace({
                      pathname: "/unlocked",
                      params: { ...target, receipt: t("blocking.emergencyUsed") },
                    }),
                })
              }
            />
          ) : null}
        </>
      }
    >
      <View className="items-center">
        <LockedApps />
        <Text accessibilityRole="header" className={`mt-4 text-center text-ink ${TYPE.headline}`}>
          {title}
        </Text>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1}
          className={`mt-1 text-ink ${clock ? "font-code text-[48px] leading-[60px] tracking-[-2px]" : "font-headline text-[40px] leading-[52px]"}`}
        >
          {clock ?? t(reason === "expired" ? "common.timesUp" : "blocking.overlayTitle")}
        </Text>
        <Text className={`text-center text-scene-soft ${TYPE.body}`}>
          {t(
            !clock
              ? "blocking.doSomething"
              : reason === "expired"
                ? "blocking.breakOver"
                : "blocking.focusedSoFar",
          )}
        </Text>
      </View>
    </ScenePage>
  );
}
