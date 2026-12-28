import { ImpactFeedbackStyle, impactAsync } from "expo-haptics";
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";

import { useColor } from "@/colors";
import { TYPE } from "@/design";
import { MotionView } from "@/motion";
import { Icon } from "@/ui";

const SIZE = 100;
const ROOM = 148;
const CENTER = (ROOM - SIZE) / 2;

/** Runs from 0 to 1, again and again. */
const useLoop = (duration: number) => {
  const value = useSharedValue(0);
  useEffect(() => {
    value.set(0);
    value.set(withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1));
    return () => cancelAnimation(value);
  }, [value, duration]);
  return value;
};

function Ripple({ order, out }: { order: number; out: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const part = (out.get() + order / 2) % 1;
    return { opacity: (1 - part) * 0.5, transform: [{ scale: 1 + part * (ROOM / SIZE - 1) }] };
  });
  return (
    <MotionView
      className="absolute rounded-full bg-good"
      style={[{ left: CENTER, top: CENTER, width: SIZE, height: SIZE }, style]}
    />
  );
}

function Ripples() {
  const out = useLoop(2600);
  return (
    <>
      <Ripple order={0} out={out} />
      <Ripple order={1} out={out} />
    </>
  );
}

/** Goes around the button while the phone asks for the finger. */
function Orbit() {
  const turn = useLoop(1100);
  const color = useColor("good");
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 360}deg` }] }));
  return (
    <MotionView
      style={[
        {
          position: "absolute",
          left: CENTER - 9,
          top: CENTER - 9,
          width: SIZE + 18,
          height: SIZE + 18,
          borderRadius: SIZE,
          borderWidth: 4,
          borderColor: "transparent",
          borderTopColor: color,
          borderRightColor: color,
        },
        style,
      ]}
    />
  );
}

/** Looks like a fingerprint sensor, so whoever touches it with a finger does the right thing. */
export function TouchTarget({ label, busy, onPress }: { label: string; busy: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={() => {
        void impactAsync(ImpactFeedbackStyle.Medium);
        onPress();
      }}
      className="items-center active:opacity-80"
    >
      <View className="items-center justify-center" style={{ width: ROOM, height: ROOM }}>
        {busy ? <Orbit /> : <Ripples />}
        <View
          className="items-center justify-center rounded-full bg-ink"
          style={{ width: SIZE, height: SIZE }}
        >
          <Icon name="fingerprint-pattern" size={52} color="on-ink" />
        </View>
      </View>
      <Text className={`text-center text-ink ${TYPE.headline}`}>{label}</Text>
    </Pressable>
  );
}
