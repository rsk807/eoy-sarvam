import { useState } from "react";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { useAnimatedStyle, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";

import { API_URL } from "@/api";
import { TYPE } from "@/design";
import { MotionView } from "@/motion";
import { Icon } from "@/ui";

const HOST_AT = API_URL.indexOf("//") + 2;

/** Split up for the colours. Joined together it is what they run, so both always match. */
const partsOf = (code: string) => [
  { text: "npx", look: "font-code text-night-good" },
  { text: " -y ", look: "text-night-accent" },
  { text: API_URL.slice(0, HOST_AT), look: "text-night-soft" },
  { text: `${API_URL.slice(HOST_AT)}/h/`, look: "text-night-text" },
  { text: code, look: "bg-brand font-code text-on-brand" },
];

export const commandFor = (code: string) =>
  partsOf(code)
    .map(({ text }) => text)
    .join("");

const BUTTONS = ["#FF5F57", "#FEBC2E", "#28C840"];

/** The three round buttons of a window. Their colours belong to the drawing, so both themes share them. */
export function WindowButtons({ size }: { size: number }) {
  return (
    <View className="flex-row" style={{ gap: size * 0.65 }}>
      {BUTTONS.map((color) => (
        <View
          key={color}
          style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }}
        />
      ))}
    </View>
  );
}

const BLINK_MS = 550;
const show = (opacity: number) => {
  "worklet";
  return withDelay(BLINK_MS, withTiming(opacity, { duration: 0 }));
};

/** The block that blinks where the next letter goes. */
export function Caret({ height }: { height: number }) {
  const style = useAnimatedStyle(() => ({ opacity: withRepeat(withSequence(show(0), show(1)), -1) }));
  return (
    <MotionView style={[{ width: height / 2, height }, style]} className="rounded-[1px] bg-night-text" />
  );
}

/** A line that they typed, or have to type. */
export function CommandLine({ code, done }: { code: string; done: boolean }) {
  const [end, setEnd] = useState<{ x: number; y: number; width: number; height: number }>();
  return (
    <View className={`flex-row gap-1.5 ${done ? "opacity-60" : ""}`}>
      <View className="h-[22px] justify-center">
        <Icon name="chevron-right" size={15} strokeWidth={3.5} color="night-good" />
      </View>
      <View className="flex-1">
        <Text
          selectable
          onTextLayout={({ nativeEvent }) => setEnd(nativeEvent.lines.at(-1))}
          className="font-code-soft text-[13px] leading-[22px] text-night-text"
        >
          {partsOf(code).map(({ text, look }) => (
            <Text key={look} className={look}>
              {text}
            </Text>
          ))}
        </Text>
        {end && !done ? (
          <View
            pointerEvents="none"
            style={{ position: "absolute", left: end.x + end.width + 5, top: end.y + (end.height - 16) / 2 }}
          >
            <Caret height={16} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The window of a terminal. Dark in both themes, as most of them are. */
export function Terminal({
  title,
  aside,
  children,
}: {
  title: string;
  /** At the other end of the title bar. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View
      className="overflow-hidden rounded-[18px] border border-night-line bg-night"
      style={{ boxShadow: "0 18px 36px -14px rgba(5, 7, 12, 0.7)" }}
    >
      <View className="min-h-[38px] flex-row items-center gap-3 border-b border-night-line bg-night-card px-3.5 py-2">
        <WindowButtons size={11} />
        <Text className={`text-night-soft ${TYPE.label}`}>{title}</Text>
        <View className="flex-1 items-end">{aside}</View>
      </View>
      <View className="min-h-[132px] gap-1.5 px-3.5 py-3.5">{children}</View>
    </View>
  );
}
