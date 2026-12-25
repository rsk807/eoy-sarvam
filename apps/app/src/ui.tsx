import { useId } from "react";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { withUniwind } from "uniwind";

import { ICONS } from "@/icons";
import type { IconName } from "@/icons";
import type { Currency } from "@/me";

export type { IconName };
export const SafeArea = withUniwind(SafeAreaView);

export const COINS: Record<
  Currency,
  { label: string; icon: IconName; color: string; soft: string; text: string }
> = {
  mind: { label: "Mind", icon: "book-open", color: "#2F54EB", soft: "bg-mind-soft", text: "text-mind" },
  health: {
    label: "Health",
    icon: "droplet",
    color: "#0D9488",
    soft: "bg-health-soft",
    text: "text-health",
  },
  strength: {
    label: "Strength",
    icon: "dumbbell",
    color: "#D97706",
    soft: "bg-strength-soft",
    text: "text-strength",
  },
  charisma: {
    label: "Charisma",
    icon: "phone",
    color: "#6D28D9",
    soft: "bg-charisma-soft",
    text: "text-charisma",
  },
};

export function Icon({
  name,
  size = 20,
  color = "#111318",
  filled = false,
}: {
  name: IconName;
  size?: number;
  color?: string;
  /** Fills simple shapes, such as the drop and the flame. */
  filled?: boolean;
}) {
  const Glyph = ICONS[name];
  return <Glyph size={size} color={color} fill={filled ? color : "none"} />;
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

export function Ring({
  size,
  progress,
  width = 14,
  colors = ["#0D9488", "#0D9488"],
  fill = "#FFFFFF",
  children,
}: {
  size: number;
  progress: number;
  width?: number;
  /** The start and end of the gradient along the ring. */
  colors?: [string, string];
  fill?: string;
  children?: ReactNode;
}) {
  const id = useId();
  const radius = (size - width) / 2;
  const length = 2 * Math.PI * radius;
  return (
    <View className="items-center justify-center" style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke="#E5E2DA" strokeWidth={width} fill={fill} />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={`url(#${id})`}
          strokeWidth={width}
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - Math.min(1, Math.max(0, progress)))}
          fill="none"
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
  primary: { box: "border-2 border-b-4 border-night bg-ink", text: "text-white", color: "#FFFFFF" },
  secondary: { box: "border-2 border-b-4 border-line bg-card", text: "text-ink", color: "#111318" },
  quiet: { box: "", text: "text-ink-soft", color: "#5A6070" },
};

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
      className={`min-h-[52px] flex-row items-center justify-center gap-2 rounded-full px-6 py-3 active:translate-y-0.5 active:border-b-2 ${look.box} ${blocked ? "opacity-50" : ""}`}
    >
      {busy ? <ActivityIndicator color={look.color} /> : null}
      {icon && !busy ? <Icon name={icon} color={look.color} /> : null}
      <Text className={`font-label text-[15px] leading-5 ${look.text}`}>{title}</Text>
      {trailingIcon ? <Icon name={trailingIcon} color={look.color} /> : null}
    </Pressable>
  );
}

export function SmallButton({
  title,
  onPress,
  disabled = false,
}: Pick<ButtonProps, "title" | "onPress" | "disabled">) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      className={`h-10 items-center justify-center rounded-full bg-ink px-4 active:opacity-80 ${disabled ? "opacity-50" : ""}`}
    >
      <Text className="font-strong text-sm text-white">{title}</Text>
    </Pressable>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <View className={`rounded-[20px] border border-b-2 border-line bg-card p-4 ${className}`}>
      {children}
    </View>
  );
}

export function IconTile({ icon, color, soft }: { icon: IconName; color: string; soft: string }) {
  return (
    <View className={`h-11 w-11 items-center justify-center rounded-2xl ${soft}`}>
      <Icon name={icon} color={color} size={22} />
    </View>
  );
}

export function Pill({ label, soft, text }: { label: string; soft: string; text: string }) {
  return (
    <View className={`rounded-full px-2.5 py-1 ${soft}`}>
      <Text className={`font-strong text-xs ${text}`}>{label}</Text>
    </View>
  );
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
