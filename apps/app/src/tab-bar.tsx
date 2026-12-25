import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

/** Space to leave at the end of a tab's content, so the floating bar covers nothing. */
export const TAB_BAR_SPACE = 108;
/** From the bottom of the screen to just above the bar. */
export const TAB_BAR_TOP = 80;

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: "Home", icon: "house" },
  tasks: { label: "Tasks", icon: "list-todo" },
  ranks: { label: "Ranks", icon: "trophy" },
  profile: { label: "Profile", icon: "user" },
};

/** The scrolling content of a tab. A footer floats above the bar and needs its own space. */
export function TabPage({
  children,
  footer,
  footerSpace = 0,
  top = 20,
}: {
  children: ReactNode;
  footer?: ReactNode;
  footerSpace?: number;
  top?: number;
}) {
  const { bottom } = useSafeAreaInsets();
  return (
    <SafeArea edges={["top"]} className="flex-1 bg-canvas">
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          gap: 12,
          paddingHorizontal: 16,
          paddingTop: top,
          paddingBottom: TAB_BAR_SPACE + footerSpace + bottom,
        }}
      >
        {children}
      </ScrollView>
      {/* Hides the content that scrolls behind the floating bar and footer. */}
      <View
        pointerEvents="none"
        className="absolute inset-x-0 bottom-0"
        style={{ height: TAB_BAR_TOP + 20 + footerSpace + bottom }}
      >
        <LinearGradient colors={["rgba(247,246,242,0)", "#F7F6F2"]} style={{ height: 20 }} />
        <View className="flex-1 bg-canvas" />
      </View>
      {footer}
    </SafeArea>
  );
}

export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-4 flex-row items-center gap-2"
      style={{ bottom: 16 + bottom }}
    >
      <View
        accessibilityRole="tablist"
        className="flex-1 flex-row gap-1 rounded-full border border-line bg-card p-1"
        style={{ boxShadow: "0 4px 6px rgba(17, 19, 24, 0.1)" }}
      >
        {state.routes.map(({ key, name }, index) => {
          const tab = TABS[name];
          const focused = state.index === index;
          return tab ? (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              hitSlop={{ top: 4, bottom: 4 }}
              onPress={() => navigateToTab(key)}
              className={`h-11 flex-1 items-center justify-center rounded-full active:opacity-70 ${focused ? "bg-sand" : ""}`}
            >
              <Icon name={tab.icon} size={20} color={focused ? "#111318" : "#5A6070"} />
              <Text
                className={`font-label text-[12px] leading-4 tracking-[0.2px] ${focused ? "text-ink" : "text-ink-soft"}`}
              >
                {tab.label}
              </Text>
            </Pressable>
          ) : null;
        })}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quick actions"
        onPress={() => router.navigate("/quick-add")}
        className="h-[52px] w-[52px] items-center justify-center rounded-full bg-ink active:opacity-80"
        style={{ boxShadow: "0 4px 6px rgba(17, 19, 24, 0.2)" }}
      >
        <Icon name="plus" size={24} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}
