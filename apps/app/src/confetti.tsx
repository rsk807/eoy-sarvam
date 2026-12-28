import { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";

import { useColor } from "@/colors";
import type { ColorName } from "@/colors";

const COLORS: Array<ColorName> = ["good", "strength", "mind", "health", "charisma"];
/** Spread out by the golden angle, so they look thrown and still land the same way every time. */
const PIECES = Array.from({ length: 30 }, (_, index) => ({
  angle: index * 2.4,
  reach: 90 + ((index * 53) % 170),
  turns: ((index * 97) % 720) - 360,
  color: COLORS[index % COLORS.length] ?? "good",
}));

function Piece({
  progress,
  angle,
  reach,
  turns,
  color,
}: (typeof PIECES)[number] & { progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const at = progress.get();
    return {
      opacity: 1 - at * at,
      transform: [
        { translateX: Math.cos(angle) * reach * at },
        { translateY: Math.sin(angle) * reach * at + 90 * at * at },
        { rotate: `${turns * at}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        { position: "absolute", width: 9, height: 14, borderRadius: 2, backgroundColor: useColor(color) },
        style,
      ]}
    />
  );
}

/** Flies out once from the middle of the box around it. */
export function Confetti() {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(1, { duration: 1300, easing: Easing.out(Easing.cubic) }));
  }, [progress]);
  return (
    <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
      {PIECES.map((piece) => (
        <Piece key={piece.angle} progress={progress} {...piece} />
      ))}
    </View>
  );
}
