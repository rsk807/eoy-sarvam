import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColor } from "@/colors";
import { SlidingPill, SlotFade, SlotLabel, useSlide } from "@/sliding-pill";
import { Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

/** Space to leave at the end of a tab's content, so the floating bar covers nothing. */
const TAB_BAR_SPACE = 108;
/** From the bottom of the screen to just above the bar. */
const TAB_BAR_TOP = 80;

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: "Home", icon: "house" },
  tasks: { label: "Tasks", icon: "list-todo" },
  ranks: { label: "Ranks", icon: "chart-no-axes-column" },
  profile: { label: "Profile", icon: "user" },
};

/** The scrolling content of a tab. A footer floats above the bar. */
export function TabPage({
  children,
  footer,
  scene,
  onRefresh,
}: {
  children: ReactNode;
  footer?: ReactNode;
  /** A picture behind the content, instead of the plain background. */
  scene?: ReactNode;
  /** Adds pull to refresh. */
  onRefresh?: () => Promise<void>;
}) {
  const { bottom } = useSafeAreaInsets();
  const canvas = useColor("canvas");
  const [footerSpace, setFooterSpace] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await onRefresh?.();
    setRefreshing(false);
  };
  return (
    <SafeArea edges={["top"]} className="flex-1 bg-canvas">
      {scene}
      <ScrollView
        refreshControl={
          onRefresh && (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refresh()}
              colorsClassName="accent-ink"
            />
          )
        }
        contentContainerStyle={{
          flexGrow: 1,
          gap: 12,
          paddingHorizontal: 16,
          paddingTop: 20,
          paddingBottom: TAB_BAR_SPACE + footerSpace + bottom,
        }}
      >
        {children}
      </ScrollView>
      {/* Hides the content that scrolls behind the floating bar and footer. */}
      {scene ? null : (
        <View
          pointerEvents="none"
          className="absolute inset-x-0 bottom-0"
          style={{ height: TAB_BAR_TOP + 20 + footerSpace + bottom }}
        >
          <LinearGradient colors={[`${canvas}00`, canvas]} style={{ height: 20 }} />
          <View className="flex-1 bg-canvas" />
        </View>
      )}
      {footer ? (
        <View
          className="absolute inset-x-4"
          style={{ bottom: TAB_BAR_TOP + bottom }}
          onLayout={({ nativeEvent }) => setFooterSpace(nativeEvent.layout.height)}
        >
          {footer}
        </View>
      ) : null}
    </SafeArea>
  );
}

export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const position = useSlide(state.index);
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-4 flex-row items-center gap-2"
      style={{ bottom: 16 + bottom }}
    >
      <View
        accessibilityRole="tablist"
        className="flex-1 flex-row gap-1 rounded-full border border-line bg-bar p-1"
        style={{ boxShadow: "0 4px 6px rgba(17, 19, 24, 0.1)" }}
      >
        <SlidingPill position={position} slots={state.routes.length} color="bg-bar-on" />
        {state.routes.map(({ key, name }, index) => {
          const tab = TABS[name];
          return tab ? (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: state.index === index }}
              hitSlop={{ top: 4, bottom: 4 }}
              onPress={() => navigateToTab(key)}
              className="h-11 flex-1 items-center justify-center rounded-full active:opacity-70"
            >
              <View>
                <Icon name={tab.icon} size={20} color="ink-soft" />
                <SlotFade position={position} slot={index}>
                  <Icon name={tab.icon} size={20} />
                </SlotFade>
              </View>
              <SlotLabel position={position} slot={index} selectedColor="ink">
                {tab.label}
              </SlotLabel>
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
        <Icon name="plus" size={24} color="on-ink" />
      </Pressable>
    </View>
  );
}
