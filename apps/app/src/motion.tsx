import { useEffect } from "react";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import Animated, {
  Easing,
  Keyframe,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { withUniwind } from "uniwind";

// Reanimated jumps straight to the end when the phone asks for less motion.
export const EASE = Easing.bezier(0.2, 0, 0, 1);
/** Between two things that arrive one after the other. */
const STAGGER_MS = 70;

export const MotionView = withUniwind(Animated.View);

// Made anew for each view, because setting the delay changes the keyframe itself.
export const rise = (order: number) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ translateY: 12 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }], easing: EASE },
  })
    .duration(420)
    .delay(order * STAGGER_MS);
export const pop = (order: number) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ scale: 0.9 }] },
    100: { opacity: 1, transform: [{ scale: 1 }], easing: EASE },
  })
    .duration(300)
    .delay(order * STAGGER_MS);

type ArriveProps = { order?: number; className?: string; children: ReactNode };

/** Moves up into place. A higher order comes later. */
export function Rise({ order = 0, className = "", children }: ArriveProps) {
  return (
    <MotionView entering={rise(order)} className={className}>
      {children}
    </MotionView>
  );
}

/** Grows into place. A higher order comes later. */
export function Pop({ order = 0, className = "", children }: ArriveProps) {
  return (
    <MotionView entering={pop(order)} className={className}>
      {children}
    </MotionView>
  );
}

/** Moves towards the value from 0 to 1, starting at `from`. */
export const useGrow = (value: number, { from = 0, duration = 800, delay = 0 } = {}) => {
  const target = Math.min(1, Math.max(0, value));
  const shown = useSharedValue(from);
  useEffect(() => {
    shown.set(withDelay(delay, withTiming(target, { duration, easing: EASE })));
  }, [shown, target, duration, delay]);
  return shown;
};

/** Fills the box around it, which has to hide what sticks out. */
export function Fill({
  value,
  from = 0,
  color,
  upright = false,
}: {
  value: number;
  from?: number;
  /** The background class. */
  color: string;
  /** Fills from the bottom instead of from the left. */
  upright?: boolean;
}) {
  const shown = useGrow(value, { from });
  const style = useAnimatedStyle(() =>
    upright
      ? { transform: [{ translateY: `${(1 - shown.get()) * 100}%` }] }
      : { transform: [{ translateX: `${(shown.get() - 1) * 100}%` }] },
  );
  return (
    <MotionView style={style} className={`absolute inset-0 ${upright ? "" : "rounded-full"} ${color}`} />
  );
}

const DIGITS = Array.from({ length: 10 }, (_, digit) => digit);

/** A column with every digit, moved so that the right one shows. */
function Digit({
  digit,
  from,
  height,
  className,
  size,
}: {
  digit: number;
  from: number;
  height: number;
  className: string;
  size: number;
}) {
  const place = useSharedValue(from);
  useEffect(() => {
    place.set(withTiming(digit, { duration: 700, easing: EASE }));
  }, [place, digit]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -place.get() * height }] }));
  return (
    <View className="overflow-hidden" style={{ height }}>
      <Animated.View style={style}>
        {DIGITS.map((shown) => (
          <Text
            key={shown}
            allowFontScaling={false}
            className={`text-center ${className}`}
            style={{ fontSize: size, lineHeight: height }}
          >
            {shown}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

/** A whole number whose digits roll when it changes. */
export function RollingNumber({
  value,
  size,
  className,
  rollIn = false,
  prefix = "",
  suffix = "",
}: {
  value: number;
  size: number;
  /** The font and the colour. */
  className: string;
  /** Also rolls up from zero when it first shows. */
  rollIn?: boolean;
  prefix?: string;
  suffix?: string;
}) {
  const height = Math.round(size * 1.2);
  const digits = Array.from(String(value), Number);
  const around = (text: string) =>
    text === "" ? null : (
      <Text allowFontScaling={false} className={className} style={{ fontSize: size, lineHeight: height }}>
        {text}
      </Text>
    );
  return (
    <View accessible accessibilityLabel={`${prefix}${value}${suffix}`} className="flex-row">
      {around(prefix)}
      {digits.map((digit, index) => (
        // Counted from the right, so the ones stay the ones when the number gets longer.
        <Digit
          key={digits.length - index}
          digit={digit}
          from={rollIn ? 0 : digit}
          height={height}
          className={className}
          size={size}
        />
      ))}
      {around(suffix)}
    </View>
  );
}
