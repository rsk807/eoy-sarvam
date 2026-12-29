import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { FadeIn } from "react-native-reanimated";

import { useBlockedApp, useFocusClock } from "@/blocked-app";
import { BreakOver } from "@/break-over";
import { BreathCircle, useBreath } from "@/breath-circle";
import { ChaiStall } from "@/chai-stall";
import { CheckInView, useCheckIn } from "@/check-in-view";
import { TYPE } from "@/design";
import { nthText } from "@/i18n/format";
import { messageOf, useEmergencyPass, useMe } from "@/me";
import { MotionView } from "@/motion";
import { ScenePage } from "@/scene";
import { lastBlocked, useLanguage, useSettings } from "@/settings";
import { dayInIndia, useNow } from "@/time";
import { triesOn, useTries } from "@/tries";
import { Button, ErrorText } from "@/ui";

const APPEAR = FadeIn.duration(400);

/** All apps together. */
const useTriesToday = () => {
  const tries = useTries((state) => state.tries);
  const today = dayInIndia(useNow());
  return [...triesOn(tries, today).values()].reduce((sum, count) => sum + count, 0);
};

/** What is blocked, and how the day is going. */
function Status() {
  const { t } = useTranslation();
  const language = useLanguage();
  const tries = useTriesToday();
  const { pausedText } = useBlockedApp();
  const { data: me } = useMe();
  const clock = useFocusClock(me);
  const today =
    tries === 0
      ? t("blocking.doSomething")
      : tries === 1
        ? t("blocking.firstTry")
        : t("blocking.nthTry", { nth: nthText(tries, language) });
  return (
    <>
      <Text maxFontSizeMultiplier={1.2} className={`text-ink ${TYPE.body}`}>
        {pausedText}
      </Text>
      <Text maxFontSizeMultiplier={1.2} className={`text-ink ${TYPE.body}`}>
        {clock ? (
          <Trans
            t={t}
            i18nKey="blocking.focusedFor"
            values={{ time: clock }}
            components={{ clock: <Text className="font-code text-ink" /> }}
          />
        ) : (
          today
        )}
      </Text>
    </>
  );
}

function EmergencyPass() {
  const { t } = useTranslation();
  const router = useRouter();
  const { target } = useBlockedApp();
  const { data: me } = useMe();
  const emergency = useEmergencyPass();
  if (!me?.emergencyPass) {
    return null;
  }
  return (
    <>
      {emergency.error ? (
        <View className="rounded-2xl bg-card p-3">
          <ErrorText>{messageOf(emergency.error, t)}</ErrorText>
        </View>
      ) : null}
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
  // A friend's challenge has its own screen, and a break that ran out is not a try.
  const { breathing, phase, hidden, breathed, screenReader } = useBreath(!expired && !heldBreak);
  const checkIn = useCheckIn();
  const { target } = useBlockedApp();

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

  const leave = () => router.replace("/");
  // It keeps its place in both views, so nothing else can turn up under a thumb.
  const backToWork = <Button title={t("blocking.backToWork")} kind="secondary" onPress={leave} />;
  if (breathing || hidden) {
    return (
      <ScenePage header={null} footer={null} pinned={backToWork}>
        {hidden ? null : <BreathCircle phase={phase} />}
      </ScenePage>
    );
  }

  // Only after a breath. On a screen that just opened, a fade keeps the layout from before the insets are known.
  const entering = breathed ? APPEAR : undefined;
  if (checkIn) {
    return (
      <MotionView key="check-in" entering={entering} className="flex-1">
        <CheckInView checkIn={checkIn} canBreathe={screenReader === false} onLeave={leave} />
      </MotionView>
    );
  }

  return (
    <MotionView key="chai" entering={entering} className="flex-1">
      <ChaiStall
        onLeave={leave}
        closed={{
          title: t("blocking.outForChai"),
          note: <Status />,
          above: <EmergencyPass />,
          below: backToWork,
        }}
      />
    </MotionView>
  );
}
