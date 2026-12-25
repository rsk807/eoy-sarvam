import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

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

const STEPS = 4;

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

/** Without a step it only shows the back button, for screens that are also opened after setup. */
export function StepHeader({
  step,
  onBack,
  onSkip,
}: {
  step?: number;
  onBack: () => void;
  onSkip?: () => void;
}) {
  return (
    <View className="flex-row items-center gap-3 pt-2">
      <RoundButton icon="arrow-back" label="Back" size={40} onPress={onBack} />
      {step === undefined ? null : (
        <>
          <View className="h-2 flex-1 overflow-hidden rounded-full border border-line bg-sand">
            <View className="h-full rounded-full bg-ink" style={{ width: `${(step / STEPS) * 100}%` }} />
          </View>
          <Text className={`text-ink-soft ${TYPE.label}`} style={{ fontVariant: ["tabular-nums"] }}>
            Step {step} of {STEPS}
          </Text>
        </>
      )}
      {onSkip ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={14}
          onPress={onSkip}
          className="px-2 py-1 active:opacity-70"
        >
          <Text className={`text-ink-soft ${TYPE.label}`}>Skip</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Spreads its sections over the height of the screen, and scrolls when they do not fit. */
export function SetupPage({ children }: { children: ReactNode }) {
  return (
    <SafeArea className="flex-1 bg-canvas">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "space-between",
          gap: 16,
          paddingHorizontal: 20,
          paddingVertical: 24,
        }}
      >
        {children}
      </ScrollView>
    </SafeArea>
  );
}

export function SetupTitle({ title, text }: { title: string; text: string }) {
  return (
    <View className="gap-1">
      <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
        {title}
      </Text>
      <Text className={`text-ink-soft ${TYPE.note}`}>{text}</Text>
    </View>
  );
}
