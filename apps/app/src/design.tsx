import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { AppLogo } from "@/app-logos";
import type { APPS } from "@/settings";
import { Icon, Logo, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

/** The type scale in the Stitch design. */
export const TYPE = {
  headlineLarge: "font-headline text-[28px] leading-[34px] tracking-[-0.5px]",
  headline: "font-headline text-[24px] leading-[30px] tracking-[-0.3px]",
  title: "font-title text-[16px] leading-[22px]",
  body: "font-body text-[15px] leading-[22px]",
  note: "font-note text-[13px] leading-[18px]",
  label: "font-label text-[12px] leading-4 tracking-[0.2px]",
  labelLarge: "font-label text-[15px] leading-5",
  code: "font-code text-[13px] leading-[18px]",
};

export const RAISED = "rounded-[20px] border-2 border-b-4 border-line bg-card";

/** A flat card with the thin bottom edge used on most screens. */
export const CARD = "rounded-[20px] border border-b-2 border-line bg-card";

/** The logo with the corner radius the design gives it at each size. */
export function LogoTile({ size, radius }: { size: number; radius: number }) {
  return (
    <View className="overflow-hidden" style={{ borderRadius: radius }}>
      <Logo size={size} />
    </View>
  );
}

export function RoundButton({
  icon,
  label,
  size = 48,
  onPress,
}: {
  icon: IconName;
  label: string;
  size?: 40 | 48;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={(48 - size) / 2}
      onPress={onPress}
      className={`items-center justify-center rounded-full border border-line bg-card active:opacity-70 ${size === 48 ? "border-b-2" : ""}`}
      style={{ width: size, height: size }}
    >
      <Icon name={icon} />
    </Pressable>
  );
}

/** Goes back, or home when the screen was opened from a notification and there is nothing behind it. */
export const useGoBack = () => {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace("/"));
};

/** A back button, a title and something small on the right. */
export function PageHeader({
  title,
  centered = false,
  large = false,
  right,
  onBack,
}: {
  title: string;
  centered?: boolean;
  large?: boolean;
  right?: ReactNode;
  onBack?: () => void;
}) {
  const goBack = useGoBack();
  return (
    <View className="flex-row items-center gap-2">
      <RoundButton icon="arrow-left" label="Back" size={40} onPress={onBack ?? goBack} />
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        className={`flex-1 text-ink ${large ? TYPE.headline : "font-title text-[18px] leading-6"} ${centered ? "text-center" : ""}`}
      >
        {title}
      </Text>
      {right ?? (centered ? <View className="w-10" /> : null)}
    </View>
  );
}

/** A scrolling page whose footer stays at the bottom of the screen. */
export function Page({
  children,
  footer,
  padding = 20,
  gap = 16,
}: {
  children: ReactNode;
  footer?: ReactNode;
  padding?: number;
  gap?: number;
}) {
  return (
    <SafeArea className="flex-1 bg-canvas">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, padding, paddingTop: 24, gap }}
      >
        {children}
      </ScrollView>
      {footer ? (
        <View className="gap-3 pb-6 pt-2" style={{ paddingHorizontal: padding }}>
          {footer}
        </View>
      ) : null}
    </SafeArea>
  );
}

export function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      hitSlop={10}
      onPress={() => onChange(!value)}
      className={`h-7 w-12 justify-center rounded-full p-1 ${value ? "items-end bg-ink" : "items-start border border-line bg-sand"}`}
    >
      <View className={`h-5 w-5 rounded-full ${value ? "bg-card" : "bg-ink-soft"}`} />
    </Pressable>
  );
}

const APP_TILES = {
  "com.instagram.android": "#D62976",
  "com.google.android.youtube": "#DC2626",
  "com.snapchat.android": "#FACC15",
} as const;

/** An app's logo on its own colour, like a home screen icon. */
export function AppTile({ id, size }: { id: (typeof APPS)[number]["id"]; size: number }) {
  return (
    <View
      className="items-center justify-center overflow-hidden"
      style={{ width: size, height: size, borderRadius: size / 3.5, backgroundColor: APP_TILES[id] }}
    >
      <AppLogo id={id} size={size * 0.68} onColor />
    </View>
  );
}
