import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { BackButton, TYPE } from "@/design";
import { Fill } from "@/motion";
import { SafeArea } from "@/ui";

const STEPS = 4;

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
  const { t } = useTranslation();
  return (
    <View className="flex-row items-center gap-3 pt-2">
      <BackButton onPress={onBack} />
      {step === undefined ? null : (
        <>
          <View className="h-2 flex-1 overflow-hidden rounded-full bg-sand">
            <Fill value={step / STEPS} from={(step - 1) / STEPS} color="bg-ink" />
          </View>
          <Text className={`text-ink-soft ${TYPE.label}`} style={{ fontVariant: ["tabular-nums"] }}>
            {t("setup.step", { step, total: STEPS })}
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
          <Text className={`text-ink-soft ${TYPE.label}`}>{t("common.skip")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Spreads its sections over the height of the screen, and scrolls when they do not fit. */
export function SetupPage({ children }: { children: ReactNode }) {
  return (
    <SafeArea className="flex-1 bg-canvas">
      <KeyboardAwareScrollView
        bottomOffset={24}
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
      </KeyboardAwareScrollView>
    </SafeArea>
  );
}

export function SetupTitle({ title, text }: { title: string; text: string }) {
  return (
    <View className="gap-1">
      <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
        {title}
      </Text>
      <Text className={`text-ink-soft ${TYPE.body}`}>{text}</Text>
    </View>
  );
}
