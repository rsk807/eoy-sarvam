import { useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { MotionView } from "@/motion";

/** Between the end of the text and its next start. */
const GAP = 48;
const PAUSE_MS = 1500;
const MS_PER_DP = 25;

/** One line of text. When it is too long, it glides past, over and over. */
export function Marquee({ children, className }: { children: string; className: string }) {
  const [room, setRoom] = useState(0);
  const [length, setLength] = useState(0);
  const focused = useIsFocused();
  const still = useReducedMotion();
  const overflows = room > 0 && length > room + 1;
  const moves = overflows && focused;
  const shift = useSharedValue(0);

  useEffect(() => {
    shift.set(0);
    if (moves) {
      const distance = length + GAP;
      const glide = withTiming(-distance, { duration: distance * MS_PER_DP, easing: Easing.linear });
      shift.set(withRepeat(withDelay(PAUSE_MS, glide), -1));
    }
    return () => cancelAnimation(shift);
  }, [shift, moves, length]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: shift.get() }] }));

  if (still) {
    return (
      <Text numberOfLines={3} className={className}>
        {children}
      </Text>
    );
  }
  return (
    // Only a scroll view lets the text be wider than the screen, which also tells how long it is.
    <ScrollView
      horizontal
      scrollEnabled={false}
      showsHorizontalScrollIndicator={false}
      pointerEvents="none"
      style={{ flexGrow: 0 }}
      onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)}
    >
      <MotionView style={[{ flexDirection: "row", gap: GAP }, style]}>
        <Text
          numberOfLines={1}
          className={className}
          onLayout={({ nativeEvent }) => setLength(nativeEvent.layout.width)}
        >
          {children}
        </Text>
        {overflows ? (
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text numberOfLines={1} className={className}>
              {children}
            </Text>
          </View>
        ) : null}
      </MotionView>
    </ScrollView>
  );
}
