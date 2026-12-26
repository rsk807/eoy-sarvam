import type { ReactNode } from "react";
import { Text, View } from "react-native";

export function SectionTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View className="min-h-6 flex-row items-center justify-between gap-3">
      <Text accessibilityRole="header" className="shrink font-title text-[18px] leading-6 text-ink">
        {title}
      </Text>
      {children}
    </View>
  );
}
