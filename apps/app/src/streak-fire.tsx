import { useIsFocused } from "expo-router";
import LottieView from "lottie-react-native";
import { useEffect, useRef } from "react";
import type { ViewStyle } from "react-native";

import fire from "../assets/streak-fire.json";

/** Burns while its screen is open. A hidden tab stays drawn, so it has to be paused there. */
export function StreakFire({ style }: { style: ViewStyle }) {
  const lottie = useRef<LottieView>(null);
  const focused = useIsFocused();
  useEffect(() => {
    if (focused) {
      lottie.current?.resume();
    } else {
      lottie.current?.pause();
    }
  }, [focused]);
  return <LottieView ref={lottie} source={fire} autoPlay loop style={style} />;
}
