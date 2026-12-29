import { useEffect } from "react";
import type { ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import { withUniwind } from "uniwind";

import { useColor } from "@/colors";
import type { ColorName } from "@/colors";
import { TYPE } from "@/design";

const AnimatedText = withUniwind(Animated.Text);

/** The space between two slots, which is gap-1. */
const GAP = 4;
// Reanimated jumps straight to the end when the phone asks for less motion.
const SPRING = { duration: 280, dampingRatio: 0.82 };

export const slideTo = (position: SharedValue<number>, slot: number) => {
  "worklet";
  position.set(withSpring(slot, SPRING));
};

/** Follows the selected slot. Halfway between the first two it is 0.5. */
export const useSlide = (selected: number) => {
  const position = useSharedValue(selected);
  useEffect(() => slideTo(position, selected), [position, selected]);
  return position;
};

/** How close the pill is to a slot, from 0 to 1. */
export const closeness = (position: SharedValue<number>, slot: number) => {
  "worklet";
  return Math.max(0, 1 - Math.abs(position.get() - slot));
};

/**
 * One pill behind a row of equal slots, for a parent with p-1 and gap-1.
 * It is laid out as the first slot, so it fits any width without being measured.
 */
export function SlidingPill({
  position,
  slots,
  color,
}: {
  position: SharedValue<number>;
  slots: number;
  /** The background class. */
  color: string;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: `${position.get() * 100}%` }, { translateX: position.get() * GAP }],
  }));
  return (
    <View pointerEvents="none" className="absolute inset-1 flex-row">
      <Animated.View style={[{ flex: 1 }, style]}>
        <View className={`flex-1 rounded-full ${color}`} />
      </Animated.View>
      <View style={{ flex: slots - 1, marginLeft: (slots - 1) * GAP }} />
    </View>
  );
}

type SlotProps = { position: SharedValue<number>; slot: number };

/** A label that takes its selected colour as the pill arrives. */
export function SlotLabel({
  position,
  slot,
  selectedColor,
  children,
}: SlotProps & { selectedColor: ColorName; children: string }) {
  const plain = useColor("ink-soft");
  const selected = useColor(selectedColor);
  const style = useAnimatedStyle(() => ({
    color: interpolateColor(closeness(position, slot), [0, 1], [plain, selected]),
  }));
  return (
    <AnimatedText maxFontSizeMultiplier={1.3} className={`text-center ${TYPE.label}`} style={style}>
      {children}
    </AnimatedText>
  );
}

/** Fades in over what is underneath as the pill arrives. */
export function SlotFade({ position, slot, children }: SlotProps & { children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: closeness(position, slot) }));
  return <Animated.View style={[{ position: "absolute" }, style]}>{children}</Animated.View>;
}
