import { useIsFocused } from "expo-router";
import { useEffect, useEffectEvent, useState } from "react";
import type { ReactNode } from "react";
import { BackHandler, StyleSheet, useWindowDimensions } from "react-native";
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { EASE } from "@/motion";

/** Where the card is on the screen, in points. */
export type Rect = { x: number; y: number; width: number; height: number };

const OPEN_MS = 520;
const CLOSE_MS = 420;
/** The inside of the border of a card. */
const CARD_RADIUS = 19;
/** The part of the way in which the text of the card gives way to the picture of the screen. */
const HANDOVER = 0.12;
/** Android never draws a view with no opacity at all, and then the water in it has nothing to draw on and stays blank. */
const FAINT = 0.02;

export type Door = {
  /** 0 is the card and 1 is the whole screen. */
  progress: SharedValue<number>;
  isOpen: boolean;
  /** Starts to open, once there is something to show. */
  open: () => void;
  close: () => void;
};

/** Opens a screen out of the card that was tapped, and closes it into that card again before leaving. */
export const useCardDoor = (leave: () => void): Door => {
  const focused = useIsFocused();
  const [state, setState] = useState<"waiting" | "open" | "closing">("waiting");
  const progress = useSharedValue(0);
  const open = () => setState((now) => (now === "waiting" ? "open" : now));
  const close = () => {
    setState("closing");
    progress.set(
      withTiming(0, { duration: CLOSE_MS, easing: EASE }, (finished) => {
        if (finished) {
          scheduleOnRN(leave);
        }
      }),
    );
  };
  useEffect(() => {
    if (state === "open") {
      progress.set(withTiming(1, { duration: OPEN_MS, easing: EASE }));
    }
  }, [progress, state]);
  const goBack = useEffectEvent(close);
  useEffect(() => {
    if (!focused) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      goBack();
      return true;
    });
    return () => subscription.remove();
  }, [focused]);
  return { progress, isOpen: state === "open", open, close };
};

/** Shows its content as large as the screen, but scaled and cut to the card on the way. Without a card it fades. */
export function CardDoor({
  door: { progress },
  from,
  children,
}: {
  door: Door;
  from: Rect | undefined;
  children: ReactNode;
}) {
  const screen = useWindowDimensions();
  const { x, y, width, height } = from ?? { x: 0, y: 0, ...screen };
  const frame = useAnimatedStyle(() => {
    const at = progress.get();
    return {
      left: x * (1 - at),
      top: y * (1 - at),
      width: interpolate(at, [0, 1], [width, screen.width]),
      height: interpolate(at, [0, 1], [height, screen.height]),
      borderRadius: from ? CARD_RADIUS * (1 - at) : 0,
      opacity: from ? interpolate(at, [0, HANDOVER], [FAINT, 1], "clamp") : Math.max(FAINT, at),
    };
  });
  const content = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(progress.get(), [0, 1], [width / screen.width, 1]) }],
  }));
  return (
    <Animated.View style={[styles.frame, frame]}>
      <Animated.View
        style={[{ width: screen.width, height: screen.height, transformOrigin: "top left" }, content]}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ frame: { position: "absolute", overflow: "hidden" } });
