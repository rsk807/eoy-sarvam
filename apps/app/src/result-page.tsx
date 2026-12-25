import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";

import { SafeArea } from "@/ui";

/** A status at the top, the result in the middle and the buttons at the bottom. Scrolls when it does not fit. */
export function ResultPage({
  status,
  children,
  footer,
  padding = 32,
}: {
  status: ReactNode;
  children: ReactNode;
  footer: ReactNode;
  padding?: number;
}) {
  return (
    <SafeArea className="flex-1 bg-canvas">
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "space-between",
          gap: 16,
          paddingHorizontal: 20,
          paddingVertical: padding,
        }}
      >
        <View className="items-center gap-2 pt-2">{status}</View>
        <View className="items-center">{children}</View>
        <View className="gap-3 pb-2">{footer}</View>
      </ScrollView>
    </SafeArea>
  );
}
