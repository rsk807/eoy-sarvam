import { useNavigation, useRouter } from "expo-router";
import { Pressable, View } from "react-native";

import { Icon, Logo } from "@/ui";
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
