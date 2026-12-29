import { useEffect, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AccessibilityInfo, AppState, Text, View } from "react-native";
import {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { useAppLock } from "@/app-lock";
import { PHASE_MS, phaseAt, useBreathing } from "@/breath";
import { useCover } from "@/cover";
import { TYPE } from "@/design";
import { timeText } from "@/i18n/format";
import { MotionView } from "@/motion";
import { useLanguage, useSettings } from "@/settings";
import { useSplash } from "@/splash";
import { useTries } from "@/tries";

const RING = 264;
const SMALL = 0.55;
/** Where the circle stands when the phone asks for less motion. */
const STILL = 0.8;

/** Undefined until the phone has answered. */
const useScreenReader = () => {
  const [on, setOn] = useState<boolean>();
  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled().then(setOn, () => setOn(false));
    const subscription = AccessibilityInfo.addEventListener("screenReaderChanged", setOn);
    return () => subscription.remove();
  }, []);
  return on;
};

/**
 * True from leaving the app until the blocks of that time are read. Android shows the old picture first when the
 * app comes back, so the options have to be gone before that.
 */
const useAway = () => {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        useTries.getState().read();
      }
      setAway(state !== "active");
    });
    return () => subscription.remove();
  }, []);
  return away;
};

/** Follows the clock and not the animation, which ends at once when the phone asks for less motion. */
const usePhase = () => {
  const breath = useBreathing((state) => state.breath);
  const now = useBreathing((state) => state.now);
  const look = useBreathing((state) => state.look);
  const phase = breath && phaseAt(breath, now);
  // The breath may have ended while this screen was closed.
  useLayoutEffect(look, [look]);
  useEffect(() => {
    if (!breath || phase === undefined) {
      return undefined;
    }
    const timer = setTimeout(look, Math.max(0, breath.startedAt + (phase + 1) * PHASE_MS - Date.now()));
    // Timers stand still while the app is away.
    const subscription = AppState.addEventListener("change", look);
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [breath, phase, now, look]);
  return phase;
};

/** Whether the options have to wait, and how far the breath is. Only a try that counts starts one. */
export const useBreath = (counts: boolean) => {
  const newest = useTries((state) => state.tries.at(-1)?.at);
  const waiting = useBreathing((state) => state.waiting);
  const bedtimeMode = useSettings((settings) => settings.bedtimeMode);
  const splash = useSplash((state) => state.shown);
  const locked = useAppLock((state) => !state.open);
  const cover = useCover(({ state }) => state !== "off");
  const screenReader = useScreenReader();
  const phase = usePhase();
  const away = useAway();
  const seen = useBreathing((state) => state.seen);
  const [breathed, setBreathed] = useState(false);
  if (phase !== undefined && !breathed) {
    setBreathed(true);
  }

  const unseen = counts && newest !== undefined && newest !== seen;

  // Before anything is drawn, so the options never show up ahead of the breath.
  useLayoutEffect(() => useTries.getState().read(), []);
  useLayoutEffect(() => {
    if (unseen) {
      useBreathing.getState().meet(newest);
    }
  }, [unseen, newest]);

  const covered = splash || locked || cover;
  useEffect(() => {
    if (waiting && !covered) {
      useBreathing.getState().begin(bedtimeMode);
    }
  }, [waiting, covered, bedtimeMode]);

  const over = !unseen && !waiting && phase === undefined;
  // A screen reader has nothing to say for seconds on end, so it gets the options at once.
  const breathing = screenReader !== true && !(over && screenReader === false);
  return { breathing, phase, hidden: away && !breathing, breathed, screenReader };
};

export function BreathCircle({ phase = 0 }: { phase: number | undefined }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const breath = useBreathing((state) => state.breath);
  const waiting = useBreathing((state) => state.waiting);
  const reducedMotion = useReducedMotion();
  const size = useSharedValue(reducedMotion ? STILL : SMALL);
  const inward = phase % 2 === 0;
  const startedAt = waiting ? undefined : breath?.startedAt;

  useEffect(() => {
    if (startedAt === undefined || reducedMotion) {
      return;
    }
    const [from, to] = inward ? [SMALL, 1] : [1, SMALL];
    // They may come back halfway.
    const part = Math.min(1, Math.max(0, (Date.now() - startedAt) / PHASE_MS - phase));
    size.set(
      withSequence(
        withTiming(from + (to - from) * part, { duration: 0 }),
        withTiming(to, { duration: PHASE_MS * (1 - part), easing: Easing.inOut(Easing.sin) }),
      ),
    );
  }, [size, startedAt, phase, inward, reducedMotion]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: size.get() }] }));

  return (
    <View className="items-center">
      <View
        className="items-center justify-center rounded-full border border-ink/40"
        style={{ width: RING, height: RING }}
      >
        <MotionView style={style} className="absolute inset-0 rounded-full bg-breath" />
        <Text maxFontSizeMultiplier={1.4} className={`text-center text-ink ${TYPE.headline}`}>
          {t(inward ? "blocking.breatheIn" : "blocking.breatheOut")}
        </Text>
      </View>
      {breath?.bedtime && !waiting ? (
        <View className="mt-10 items-center gap-1">
          <Text className={`text-center text-ink ${TYPE.headlineLarge}`}>
            {t("blocking.itIs", { time: timeText(new Date(breath.startedAt), language) })}
          </Text>
          <Text className={`text-center text-scene-soft ${TYPE.body}`}>{t("blocking.twoBreaths")}</Text>
        </View>
      ) : null}
    </View>
  );
}
