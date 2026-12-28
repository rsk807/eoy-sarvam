import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { FadeIn, FadeInUp } from "react-native-reanimated";

import { AppTile } from "@/app-logos";
import { useBlockedApp, useFocusClock } from "@/blocked-app";
import { BreakOver } from "@/break-over";
import { BreathCircle, useBreath } from "@/breath-circle";
import { TYPE } from "@/design";
import { nthText } from "@/i18n/format";
import { messageOf, useEmergencyPass, useMe } from "@/me";
import type { Currency } from "@/me";
import { EASE, MotionView, Pop } from "@/motion";
import { READING_REWARD, WATER_REWARD } from "@/rewards";
import { ScenePage } from "@/scene";
import { APPS, lastBlocked, useLanguage, useSettings } from "@/settings";
import { dayInIndia, useNow } from "@/time";
import { triesOn, useTries } from "@/tries";
import { Button, COINS, ErrorText, Icon } from "@/ui";
import { useGlassWait } from "@/water";

const APPEAR = FadeIn.duration(400);
const LOCK_DROP = FadeInUp.duration(400).delay(500).easing(EASE);

function TaskChip({
  currency,
  title,
  reward,
  label,
  onPress,
}: {
  currency: Currency;
  title: string;
  reward: string;
  label: string;
  onPress: () => void;
}) {
  const coin = COINS[currency];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-[52px] flex-1 flex-row items-center gap-2 rounded-[20px] bg-card px-4 active:opacity-80"
    >
      <Icon name={coin.icon} color={coin.color} />
      <Text className="flex-1 font-strong text-[15px] leading-5 text-ink">{title}</Text>
      <Text className={`${coin.text} ${TYPE.code}`}>{reward}</Text>
    </Pressable>
  );
}

/** Opens the water, where a glass is added. */
function WaterChip({ done }: { /** No more glasses are paid today. */ done: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const wait = useGlassWait();
  const reward = done ? t("common.done") : `+${WATER_REWARD}`;
  return (
    <TaskChip
      currency="health"
      title={t("blocking.water")}
      reward={wait?.minutes ?? reward}
      label={wait ? t("home.nextGlass", { time: wait.clock }) : t("home.addGlass")}
      onPress={() => router.navigate("/water")}
    />
  );
}

/** The apps settle into place, and then the lock drops onto them. */
function LockedApps() {
  return (
    <View className="items-center pb-5">
      <View className="flex-row gap-3">
        {APPS.map(({ id }, index) => (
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

/** All apps together. */
const useTriesToday = () => {
  const tries = useTries((state) => state.tries);
  const today = dayInIndia(useNow());
  return [...triesOn(tries, today).values()].reduce((sum, count) => sum + count, 0);
};

function TryCount({ count, clock }: { count: number; clock: string | undefined }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const { pausedText } = useBlockedApp();
  return (
    <>
      <Text className={`mt-4 text-center text-scene-soft ${TYPE.body}`}>{pausedText}</Text>
      <Text
        accessibilityRole="header"
        className="mt-1 text-center font-headline text-[32px] leading-[40px] tracking-[-0.5px] text-ink"
      >
        {count === 1 ? t("blocking.firstTry") : t("blocking.nthTry", { nth: nthText(count, language) })}
      </Text>
      <Text className={`mt-2 text-center text-scene-soft ${TYPE.body}`}>
        {clock ? (
          <Trans
            t={t}
            i18nKey="blocking.focusedFor"
            values={{ time: clock }}
            components={{ clock: <Text className="font-code text-ink" /> }}
          />
        ) : (
          t("blocking.doSomething")
        )}
      </Text>
    </>
  );
}

/** The blocker opens this screen with the name of the app it stopped. */
export default function BlockedScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const expired = reason === "expired";
  const heldBreak = useSettings((settings) => settings.heldBreak);
  const tries = useTriesToday();
  // A friend's challenge has its own screen, and a break that ran out is not a try.
  const { breathing, phase, hidden, breathed } = useBreath(!expired && !heldBreak);
  const { pausedText, target } = useBlockedApp();
  const { data: me } = useMe();
  const clock = useFocusClock(me);
  const emergency = useEmergencyPass();

  useEffect(() => {
    if (target.package) {
      lastBlocked.set(target.package);
    }
  }, [target.package]);

  if (heldBreak) {
    return <Redirect href={{ pathname: "/challenge/[id]", params: { id: heldBreak.id } }} />;
  }

  if (expired) {
    return <BreakOver />;
  }

  const waterDone = me !== undefined && me.water.glasses >= me.water.cap;

  // Only after a breath. On a screen that just opened, a fade keeps the layout from before the insets are known.
  const appear = breathed ? APPEAR : undefined;
  // It keeps its place in both views, so nothing else can turn up under a thumb.
  const backToWork = (
    <Button title={t("blocking.backToWork")} kind="secondary" onPress={() => router.replace("/")} />
  );
  if (breathing || hidden) {
    return (
      <ScenePage header={null} footer={null} pinned={backToWork}>
        {hidden ? null : <BreathCircle phase={phase} />}
      </ScenePage>
    );
  }

  return (
    <ScenePage
      pinned={backToWork}
      header={
        <MotionView entering={appear} className="flex-row items-center justify-between gap-3">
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
        </MotionView>
      }
      footer={
        <MotionView entering={appear} className="gap-2">
          {emergency.error ? (
            <View className="rounded-2xl bg-card p-3">
              <ErrorText>{messageOf(emergency.error, t)}</ErrorText>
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
            <WaterChip done={waterDone} />
          </View>
          <Button
            title={t("blocking.buyTime")}
            onPress={() => router.navigate({ pathname: "/buy", params: target })}
          />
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
        </MotionView>
      }
    >
      <MotionView entering={appear} className="items-center">
        <LockedApps />
        {tries > 0 ? (
          <TryCount count={tries} clock={clock} />
        ) : (
          <>
            <Text accessibilityRole="header" className={`mt-4 text-center text-ink ${TYPE.headline}`}>
              {pausedText}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1}
              className={`mt-1 text-ink ${clock ? "font-code text-[48px] leading-[60px] tracking-[-2px]" : "font-headline text-[40px] leading-[52px]"}`}
            >
              {clock ?? t("blocking.overlayTitle")}
            </Text>
            <Text className={`text-center text-scene-soft ${TYPE.body}`}>
              {t(clock ? "blocking.focusedSoFar" : "blocking.doSomething")}
            </Text>
          </>
        )}
      </MotionView>
    </ScenePage>
  );
}
