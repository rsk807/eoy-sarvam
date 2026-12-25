import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  ZoomIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";

import { Icon } from "@/ui";
import type { IconName } from "@/ui";

const SIZE = 200;
const CONFETTI = ["#D97706", "#2F54EB", "#0D9488", "#6D28D9", "#FBBF24"];
const PIECES = Array.from({ length: 16 }, (_, index) => ({
  angle: (index / 16) * 2 * Math.PI,
  distance: index % 2 === 0 ? 124 : 98,
  color: CONFETTI[index % CONFETTI.length],
  long: index % 3 === 0,
}));

function Piece({
  piece: { angle, distance, color, long },
  thrown,
}: {
  piece: (typeof PIECES)[number];
  thrown: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const far = distance * thrown.get();
    return {
      opacity: interpolate(thrown.get(), [0, 0.1, 0.7, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: Math.cos(angle) * far },
        { translateY: Math.sin(angle) * far + 28 * thrown.get() ** 2 },
        { rotate: `${angle + thrown.get() * 4}rad` },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: "absolute" }, style]}>
      <View className="rounded-sm" style={{ width: long ? 14 : 8, height: 8, backgroundColor: color }} />
    </Animated.View>
  );
}

/** The badge at the top of a reward, with one burst of confetti. */
export function RewardBurst({ icon, color, soft }: { icon: IconName; color: string; soft: string }) {
  const thrown = useSharedValue(0);
  useEffect(() => {
    thrown.set(withDelay(250, withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) })));
  }, [thrown]);
  return (
    <View className="items-center justify-center" style={{ width: SIZE, height: SIZE }}>
      <Animated.View entering={FadeIn.delay(200).duration(400)} style={{ position: "absolute" }}>
        <View className={`h-[176px] w-[176px] rounded-full ${soft}`} />
      </Animated.View>
      {PIECES.map((piece) => (
        <Piece key={piece.angle} piece={piece} thrown={thrown} />
      ))}
      <Animated.View entering={ZoomIn.springify().damping(12)}>
        <View
          className="h-[120px] w-[120px] items-center justify-center rounded-full border-4 border-white"
          style={{ backgroundColor: color }}
        >
          <Icon name={icon} size={56} color="#FFFFFF" />
        </View>
      </Animated.View>
    </View>
  );
}
