import { useEffect } from "react";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { useColor } from "@/colors";

/** Breathes while the agent works. */
export function AgentDot({ working, size }: { working: boolean; size: number }) {
  const color = useColor(working ? "mind" : "scene-soft");
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.set(
      working ? withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true) : 0,
    );
  }, [pulse, working]);

  const style = useAnimatedStyle(() => ({
    opacity: 1 - pulse.get() * 0.55,
    transform: [{ scale: 1 + pulse.get() * 0.25 }],
  }));
  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}
