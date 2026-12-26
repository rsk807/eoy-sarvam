import { useEffect } from "react";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { withUniwind } from "uniwind";

import { useColor } from "@/colors";
import type { ColorName } from "@/colors";
import { ICONS } from "@/icons";
import type { IconName } from "@/icons";
import type { Currency } from "@/me";

export type { IconName };
export const SafeArea = withUniwind(SafeAreaView);

export const COINS: Record<
  Currency,
  { label: string; icon: IconName; color: ColorName; soft: string; text: string }
> = {
  mind: { label: "Mind", icon: "book-open", color: "mind", soft: "bg-mind-soft", text: "text-mind" },
  health: {
    label: "Health",
    icon: "droplet",
    color: "health",
    soft: "bg-health-soft",
    text: "text-health",
  },
  strength: {
    label: "Strength",
    icon: "dumbbell",
    color: "strength",
    soft: "bg-strength-soft",
    text: "text-strength",
  },
  charisma: {
    label: "Charisma",
    icon: "phone",
    color: "charisma",
    soft: "bg-charisma-soft",
    text: "text-charisma",
  },
};

export function Icon({
  name,
  size = 20,
  color = "ink",
  strokeWidth = 2,
}: {
  name: IconName;
  size?: number;
  color?: ColorName;
  strokeWidth?: number;
}) {
  const Glyph = ICONS[name];
  return <Glyph size={size} color={useColor(color)} strokeWidth={strokeWidth} />;
}

export function Logo({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256">
      <Defs>
        <LinearGradient id="tile" x1="0" y1="0" x2="256" y2="256" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#191D29" />
          <Stop offset="1" stopColor="#0B0D13" />
        </LinearGradient>
        <LinearGradient id="spark" x1="130" y1="114" x2="196" y2="56" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#6C8CFF" />
          <Stop offset="1" stopColor="#2DD4BF" />
        </LinearGradient>
      </Defs>
      <Rect width="256" height="256" rx="60" fill="url(#tile)" />
      <Rect
        x="2"
        y="2"
        width="252"
        height="252"
        rx="58"
        stroke="#FFFFFF"
        strokeOpacity={0.12}
        strokeWidth="2"
        fill="none"
      />
      <Rect x="74" y="64" width="32" height="128" rx="16" fill="#F3F5F8" />
      <Rect x="132" y="132" width="32" height="60" rx="16" fill="#F3F5F8" opacity="0.4" />
      <Path
        d="M132 106L172 66C177 61 186 64.5 186 71.5V106C186 111.5 181.5 116 176 116H142C136.5 116 132 111.5 132 106Z"
        fill="url(#spark)"
      />
      <Path d="M136 122L168 90" stroke="#0B0D13" strokeWidth="6" strokeLinecap="round" />
    </Svg>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Glides to each new value over a second, so a countdown drains without steps. */
export function Ring({
  size,
  width,
  progress,
  children,
}: {
  size: number;
  width: number;
  progress: number;
  children: ReactNode;
}) {
  const radius = (size - width) / 2;
  const length = 2 * Math.PI * radius;
  const shown = useSharedValue(progress);
  useEffect(() => {
    shown.set(withTiming(progress, { duration: 1000, easing: Easing.linear }));
  }, [shown, progress]);
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - Math.min(1, Math.max(0, shown.get()))),
  }));
  const circle = { cx: size / 2, cy: size / 2, r: radius, strokeWidth: width, fill: "none" };
  return (
    <View className="items-center justify-center" style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle {...circle} stroke={useColor("line-deep")} strokeOpacity={0.5} />
        <AnimatedCircle
          {...circle}
          stroke={useColor("ink")}
          strokeLinecap="round"
          strokeDasharray={length}
          animatedProps={animatedProps}
        />
      </Svg>
      {children}
    </View>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  icon?: IconName;
  trailingIcon?: IconName;
  kind?: "primary" | "secondary" | "quiet";
  disabled?: boolean;
  busy?: boolean;
};

const BUTTON_KINDS = {
  primary: { box: "bg-ink", text: "text-on-ink", color: "on-ink", spinner: "accent-on-ink" },
  secondary: {
    box: "border border-line-deep bg-card",
    text: "text-ink",
    color: "ink",
    spinner: "accent-ink",
  },
  quiet: { box: "", text: "text-ink", color: "ink", spinner: "accent-ink" },
} as const;

export function Button({
  title,
  onPress,
  icon,
  trailingIcon,
  kind = "primary",
  disabled = false,
  busy = false,
}: ButtonProps) {
  const look = BUTTON_KINDS[kind];
  const blocked = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: blocked, busy }}
      disabled={blocked}
      onPress={onPress}
      className={`min-h-[52px] flex-row items-center justify-center gap-2 rounded-full px-6 py-3 active:opacity-80 ${look.box} ${blocked ? "opacity-50" : ""}`}
    >
      {busy ? <ActivityIndicator colorClassName={look.spinner} /> : null}
      {icon && !busy ? <Icon name={icon} color={look.color} /> : null}
      <Text className={`font-label text-[15px] leading-5 ${look.text}`}>{title}</Text>
      {trailingIcon ? <Icon name={trailingIcon} color={look.color} /> : null}
    </Pressable>
  );
}

/** The pill at the end of a row. */
export function SmallButton({
  title,
  label = title,
  icon,
  outline = false,
  busy = false,
  onPress,
}: {
  title: string;
  /** Read aloud instead of the title when that is too short to stand alone. */
  label?: string;
  icon?: IconName;
  /** The quieter one of two. */
  outline?: boolean;
  busy?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      hitSlop={4}
      onPress={onPress}
      className={`min-h-[40px] flex-row items-center justify-center gap-1.5 rounded-full px-4 active:opacity-80 ${outline ? "border border-scene-soft" : "bg-ink"} ${busy ? "opacity-50" : ""}`}
    >
      {icon ? <Icon name={icon} size={16} color={outline ? "ink" : "on-ink"} /> : null}
      <Text className={`font-strong text-[14px] leading-5 ${outline ? "text-ink" : "text-on-ink"}`}>
        {title}
      </Text>
    </Pressable>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <View className={`rounded-[20px] border border-line bg-card p-4 ${className}`}>{children}</View>;
}

export function Heading({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <Text accessibilityRole="header" className={`font-headline text-[28px] leading-9 text-ink ${className}`}>
      {children}
    </Text>
  );
}

export function ErrorText({ children }: { children: string }) {
  return (
    <Text accessibilityLiveRegion="polite" className="text-center font-body text-sm text-bad">
      {children}
    </Text>
  );
}
