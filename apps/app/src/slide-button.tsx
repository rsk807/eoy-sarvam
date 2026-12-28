import { ImpactFeedbackStyle, impactAsync } from "expo-haptics";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { MotionView } from "@/motion";
import { Icon } from "@/ui";
import type { IconName } from "@/ui";

/** The round end that a thumb drags. The track is 4 points larger on each side. */
const KNOB = 52;
/** How much of the way counts as all of it. */
const FAR_ENOUGH = 0.9;
const BACK = { duration: 320, dampingRatio: 0.8 };

type Wait = {
  text: string;
  /** How much of it is left, from 1 down to 0. */
  part: number;
};

/** The same words lie on the track and in the filled part, so they change colour exactly where that ends. */
function Words({ width, color, children }: { width: number; color: string; children: string }) {
  return (
    <View className="absolute inset-y-0 left-0 justify-center" style={{ width, paddingHorizontal: KNOB }}>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.3}
        className={`text-center font-label text-[15px] leading-5 ${color}`}
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {children}
      </Text>
    </View>
  );
}

/** One of the two round ends. */
function End({ side, children }: { side: string; children: ReactNode }) {
  return (
    <View
      className={`absolute inset-y-0 items-center justify-center rounded-full ${side}`}
      style={{ width: KNOB }}
    >
      {children}
    </View>
  );
}

/** A button that has to be slid to the end, so it is never pressed by accident. While it waits, it drains. */
export function SlideButton({
  title,
  label,
  icon,
  busy = false,
  wait,
  onSlide,
}: {
  title: string;
  /** Read aloud instead of the title, because a screen reader presses it with a double tap. */
  label: string;
  icon: IconName;
  busy?: boolean;
  /** Until it can be used again. */
  wait: Wait | undefined;
  onSlide: () => void;
}) {
  const [width, setWidth] = useState(0);
  const way = Math.max(1, width - KNOB);
  const rest = wait?.part ?? 0;
  const blocked = busy || wait !== undefined;
  const at = useSharedValue(rest);
  useEffect(() => {
    if (!busy) {
      at.set(rest > 0 ? withTiming(rest, { duration: 1000, easing: Easing.linear }) : withSpring(0, BACK));
    }
  }, [at, busy, rest]);
  const finish = () => {
    void impactAsync(ImpactFeedbackStyle.Medium);
    onSlide();
  };
  const slide = usePanGesture({
    enabled: !blocked,
    activeOffsetX: [-4, 4],
    onUpdate: ({ translationX }) => {
      at.set(Math.min(1, Math.max(0, translationX / way)));
    },
    onDeactivate: ({ canceled }) => {
      if (!canceled && at.get() >= FAR_ENOUGH) {
        at.set(withTiming(1, { duration: 120 }));
        scheduleOnRN(finish);
      } else {
        at.set(withSpring(0, BACK));
      }
    },
  });
  const filled = useAnimatedStyle(() => ({ width: KNOB + at.get() * way }));
  const words = wait?.text ?? title;
  return (
    <GestureDetector gesture={slide}>
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={wait?.text ?? label}
        accessibilityState={{ disabled: blocked, busy }}
        accessibilityActions={blocked ? [] : [{ name: "activate" }]}
        onAccessibilityAction={finish}
        className="rounded-full bg-breath p-1"
      >
        <View style={{ height: KNOB }} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
          {/* While it waits it is see-through, so that it does not look like something to press. */}
          {wait ? (
            <MotionView className="absolute inset-y-0 left-0 rounded-full bg-breath" style={filled} />
          ) : null}
          <Words width={width} color="text-ink">
            {words}
          </Words>
          {wait ? (
            <End side="left-0">
              <Icon name="hourglass" />
            </End>
          ) : (
            <>
              <End side="right-0">
                <Icon name="arrow-right" color="scene-soft" />
              </End>
              <MotionView
                className="absolute inset-y-0 left-0 overflow-hidden rounded-full bg-ink"
                style={filled}
              >
                <Words width={width} color="text-on-ink">
                  {words}
                </Words>
                <End side="right-0 bg-ink">
                  {busy ? (
                    <ActivityIndicator colorClassName="accent-on-ink" />
                  ) : (
                    <Icon name={icon} color="on-ink" />
                  )}
                </End>
              </MotionView>
            </>
          )}
        </View>
      </View>
    </GestureDetector>
  );
}
