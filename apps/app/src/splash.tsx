import { nativeApplicationVersion } from "expo-application";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import Animated, {
  Easing,
  FadeOut,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { create } from "zustand";

import { LogoTile, TYPE } from "@/design";
import { APP_NAME } from "@/settings";
import { SafeArea } from "@/ui";

const SHOWN_MS = 1400;
const FILL = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;

function PulseRing() {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) }), -1, true));
    return () => {
      cancelAnimation(pulse);
    };
  }, [pulse]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.35 - pulse.get() * 0.23,
    transform: [{ scale: 1 + pulse.get() * 0.12 }],
  }));

  return (
    <Animated.View style={[FILL, style]}>
      <View className="flex-1 rounded-full bg-mind/20" />
    </Animated.View>
  );
}

function Dot({ delay, color }: { delay: number; color: string }) {
  const bounce = useSharedValue(0);

  useEffect(() => {
    const half = { duration: 560, easing: Easing.inOut(Easing.ease) };
    const rest = withTiming(0, { duration: 280 });
    bounce.set(
      withDelay(delay, withRepeat(withSequence(withTiming(1, half), withTiming(0, half), rest), -1)),
    );
    return () => {
      cancelAnimation(bounce);
    };
  }, [bounce, delay]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.45 + bounce.get() * 0.55,
    transform: [{ scale: 0.75 + bounce.get() * 0.35 }],
  }));

  return (
    <Animated.View style={style}>
      <View className={`h-2 w-2 rounded-full ${color}`} />
    </Animated.View>
  );
}

export const useSplash = create(() => ({ shown: true }));

/** Covers the app for a moment each time it starts. */
export function Splash() {
  const { t } = useTranslation();
  const shown = useSplash((state) => state.shown);

  useEffect(() => {
    const timer = setTimeout(() => useSplash.setState({ shown: false }), SHOWN_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!shown) {
    return null;
  }
  return (
    <Animated.View exiting={FadeOut.duration(200)} style={FILL}>
      <SafeArea className="flex-1 bg-canvas" accessibilityViewIsModal>
        <View className="flex-1 px-6 py-8">
          <View className="flex-1 items-center justify-center gap-5">
            <View className="h-[132px] w-[132px] items-center justify-center">
              <PulseRing />
              <LogoTile size={104} radius={24} />
            </View>
            <View className="items-center gap-2">
              <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
                {APP_NAME}
              </Text>
              <Text className={`text-center text-ink-soft ${TYPE.body}`}>{t("start.splashText")}</Text>
            </View>
          </View>
          <View className="items-center gap-3 pb-4">
            <View className="flex-row items-center gap-2 rounded-full border border-line bg-card px-4 py-2">
              <View className="flex-row items-center gap-1">
                <Dot delay={0} color="bg-mind" />
                <Dot delay={200} color="bg-mind" />
                <Dot delay={400} color="bg-ink" />
              </View>
              <Text className={`text-ink-soft ${TYPE.label}`}>{t("start.splashCheck")}</Text>
            </View>
            <Text className={`text-ink-soft ${TYPE.note}`}>
              {t("start.companion")}
              {nativeApplicationVersion ? ` • v${nativeApplicationVersion}` : ""}
            </Text>
          </View>
        </View>
      </SafeArea>
    </Animated.View>
  );
}
