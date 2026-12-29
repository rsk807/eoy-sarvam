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
/** Soft fade on each edge while gliding, so letters never end in a hard cut. */
const FADE = 16;

/** Wraps up to `lines` lines; only glides with a soft edge fade when a title still overflows. */
export function Marquee({
  children,
  className,
  lines = 2,
}: {
  children: string;
  className: string;
  lines?: number;
}) {
  const [room, setRoom] = useState(0);
  const [wrapped, setWrapped] = useState({ text: "", room: 0, count: 0 });
  const [length, setLength] = useState(0);
  const focused = useIsFocused();
  const still = useReducedMotion();
  const measured = room > 0 && wrapped.text === children && wrapped.room === room;
  const needsGlide = !still && measured && wrapped.count > lines;
  const overflows = needsGlide && length > room + 1;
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
  }, [shift, moves, length, children]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: shift.get() }] }));

  if (still) {
    return (
      <Text numberOfLines={lines} className={className}>
        {children}
      </Text>
    );
  }

  return (
    <View
      onLayout={({ nativeEvent }) => {
        const next = Math.round(nativeEvent.layout.width);
        if (next > 0 && next !== room) {
          setRoom(next);
        }
      }}
    >
      {/* Measures the true wrapped line count at this width, because Android truncates onTextLayout when numberOfLines is set. */}
      {room > 0 ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ position: "absolute", top: 0, left: 0, width: room, opacity: 0 }}
        >
          <Text
            key={`${room}:${children}`}
            className={className}
            onTextLayout={({ nativeEvent }) =>
              setWrapped({ text: children, room, count: nativeEvent.lines.length })
            }
          >
            {children}
          </Text>
        </View>
      ) : null}

      {needsGlide ? (
        // Only a scroll view lets the text be wider than the screen, which also tells how long it is.
        // Negative left margin + left padding puts the first letter flush at rest while fading both edges when gliding.
        <ScrollView
          horizontal
          scrollEnabled={false}
          showsHorizontalScrollIndicator={false}
          fadingEdgeLength={{ start: FADE, end: FADE }}
          pointerEvents="none"
          style={{ flexGrow: 0, marginLeft: -FADE }}
          contentContainerStyle={{ paddingLeft: FADE }}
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
      ) : (
        <Text numberOfLines={lines} className={className}>
          {children}
        </Text>
      )}
    </View>
  );
}
