import { useNavigation, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { Logo } from "@/cat";
import { Icon } from "@/ui";
import type { IconName } from "@/ui";

/** The type scale in the Stitch design. */
export const TYPE = {
  headlineLarge: "font-headline text-[28px] leading-[38px] tracking-[-0.5px]",
  headline: "font-headline text-[24px] leading-[32px] tracking-[-0.3px]",
  title: "font-title text-[16px] leading-[22px]",
  body: "font-body text-[15px] leading-[22px]",
  note: "font-note text-[13px] leading-[18px]",
  label: "font-label text-[12px] leading-4 tracking-[0.2px]",
  labelLarge: "font-label text-[15px] leading-5",
  code: "font-code text-[13px] leading-[18px]",
};

export const CARD = "rounded-[20px] border border-line bg-card";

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
      className="items-center justify-center rounded-full border border-line bg-card active:opacity-70"
      style={{ width: size, height: size }}
    >
      <Icon name={icon} />
    </Pressable>
  );
}

/** Its arrow lines up with the text below it. The area that takes a tap is larger than it looks. */
export function BackButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("common.back")}
      hitSlop={{ top: 4, bottom: 4, left: 16, right: 12 }}
      onPress={onPress}
      className="-ml-2 h-10 w-6 items-center justify-center active:opacity-50"
    >
      <Icon name="chevron-left" size={24} strokeWidth={2.25} />
    </Pressable>
  );
}

/** Goes back, or home when the screen was opened from a notification and there is nothing behind it. */
export const useGoBack = () => {
  const router = useRouter();
  const navigation = useNavigation();
  return () => {
    // The button stays on screen while the page slides away, and a second tap would leave another page.
    if (!navigation.isFocused()) {
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };
};
