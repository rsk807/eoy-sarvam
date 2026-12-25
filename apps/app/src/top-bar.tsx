import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Icon } from "@/ui";

export function TopBar({ children }: { children?: ReactNode }) {
  const router = useRouter();
  return (
    <View className="flex-row items-center gap-3 px-4 py-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={8}
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        className="h-11 w-11 items-center justify-center rounded-full border border-line bg-card active:opacity-80"
      >
        <Icon name="arrow-left" />
      </Pressable>
      <View className="flex-1">{children}</View>
    </View>
  );
}
