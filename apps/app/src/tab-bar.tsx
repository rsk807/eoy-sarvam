import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Fragment, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { useColor } from "@/colors";
import { useFriends } from "@/friends";
import { SlotFade, slideTo, useSlide } from "@/sliding-pill";
import { useStop } from "@/tour-stops";
import { Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

/** Space to leave at the end of a tab's content, so the floating bar covers nothing. */
const TAB_BAR_SPACE = 102;
/** From the bottom of the screen to just above the bar. */
const TAB_BAR_TOP = 74;
/** The buttons are 44 high, and this makes them 48 or more to touch. */
const TOUCH_SLOP = { top: 4, bottom: 4 };
/** How often to look for new friend requests while the bar shows. */
const REQUESTS_EVERY_MS = 60_000;

/** Two tabs, the plus button, two tabs. */
const SLOTS = 5;
const PLUS_SLOT = 2;
const slotOf = (index: number) => (index < PLUS_SLOT ? index : index + 1);

const TABS = [
  { name: "index", icon: "house" },
  { name: "tasks", icon: "list-todo" },
  { name: "friends", icon: "users" },
  { name: "profile", icon: "cat" },
] as const;

type TabState = { index: number; routes: ReadonlyArray<{ key: string; name: string }> };
/** For showing the bar outside the tabs, with Home open. */
export const HOME_TAB: TabState = { index: 0, routes: TABS.map(({ name }) => ({ key: name, name })) };

/** The scrolling content of a tab. A footer floats above the bar. */
export function TabPage({
  children,
  footer,
  scene,
  onRefresh,
  titled = false,
  scrolls = true,
  top = titled ? 12 : 20,
  statusBar,
}: {
  children: ReactNode;
  footer?: ReactNode;
  /** A picture behind the content, instead of the plain background. */
  scene?: ReactNode;
  /** Adds pull to refresh. */
  onRefresh?: () => Promise<void>;
  /** For a page under a title that stays in place, which has left space for the status bar already. */
  titled?: boolean;
  /** Without scrolling, the content is exactly as high as the page and has to fit in it. */
  scrolls?: boolean;
  top?: number;
  /** The colour behind the status bar, for a page with a coloured top. */
  statusBar?: string | undefined;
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
    <SafeArea edges={titled ? [] : ["top"]} className={`flex-1 ${statusBar ?? "bg-canvas"}`}>
      {scene}
      <ScrollView
        className={statusBar ? "bg-canvas" : ""}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={scrolls}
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
          flexShrink: scrolls ? 0 : 1,
          gap: 12,
          paddingHorizontal: 16,
          paddingTop: top,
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

/** Sits behind the open tab, in the shape of the plus button, and passes behind that button. */
function OpenTile({ position }: { position: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: `${position.get() * 100}%` }] }));
  return (
    <View pointerEvents="none" className="absolute inset-1 flex-row">
      <Animated.View style={[{ flex: 1, alignItems: "center" }, style]}>
        <View className="h-11 w-[52px] rounded-[16px] bg-bar-on" />
      </Animated.View>
      <View style={{ flex: SLOTS - 1 }} />
    </View>
  );
}

function PlusButton() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View className="flex-1 items-center">
      <Pressable
        ref={useStop("plus")}
        accessibilityRole="button"
        accessibilityLabel={t("tabs.quickActions")}
        hitSlop={TOUCH_SLOP}
        onPress={() => router.navigate("/quick-add")}
        className="h-11 w-[52px] items-center justify-center rounded-[16px] bg-ink active:opacity-80"
      >
        <Icon name="plus" size={24} color="on-ink" />
      </Pressable>
    </View>
  );
}

/** Opens as soon as a finger touches it. The pill leaves right then, also when the app is busy drawing the page. */
function TabButton({
  position,
  slot,
  icon,
  label,
  selected,
  waiting,
  stop,
  onOpen,
}: {
  position: SharedValue<number>;
  slot: number;
  icon: IconName;
  label: string;
  selected: boolean;
  /** Shows a red dot. */
  waiting: boolean;
  /** Where the tour points at it. */
  stop: ReturnType<typeof useStop>;
  onOpen: () => void;
}) {
  const open = () => {
    if (!selected) {
      onOpen();
    }
  };
  const touch = useTapGesture({
    hitSlop: TOUCH_SLOP,
    onBegin: () => {
      slideTo(position, slot);
      scheduleOnRN(open);
    },
  });
  return (
    <GestureDetector gesture={touch}>
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        // Only a screen reader gets here without a touch.
        onPress={open}
        className="h-11 flex-1 items-center justify-center"
      >
        <View ref={stop} className="p-2">
          <View>
            <Icon name={icon} size={22} strokeWidth={1.75} color="ink-soft" />
            <SlotFade position={position} slot={slot}>
              <Icon name={icon} size={22} strokeWidth={2.25} />
            </SlotFade>
            {waiting ? (
              <View
                className={`absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 bg-bad ${selected ? "border-bar-on" : "border-bar"}`}
              />
            ) : null}
          </View>
        </View>
      </Pressable>
    </GestureDetector>
  );
}

export function TabBar({ state, onOpen }: { state: TabState; onOpen: (name: string) => void }) {
  const { bottom } = useSafeAreaInsets();
  const { t } = useTranslation();
  const position = useSlide(slotOf(state.index));
  const friends = useStop("friends");
  const requests = useFriends(REQUESTS_EVERY_MS).data?.requests.length ?? 0;
  return (
    <View
      accessibilityRole="tablist"
      className="absolute inset-x-4 flex-row items-center rounded-[21px] border border-line bg-bar p-1"
      style={{ bottom: 10 + bottom, boxShadow: "0 8px 24px rgba(17, 19, 24, 0.08)" }}
    >
      <OpenTile position={position} />
      {state.routes.map(({ key, name }, index) => {
        const tab = TABS.find((known) => known.name === name);
        const waiting = tab?.name === "friends" && requests > 0;
        return tab ? (
          <Fragment key={key}>
            {index === PLUS_SLOT ? <PlusButton /> : null}
            <TabButton
              position={position}
              slot={slotOf(index)}
              icon={tab.icon}
              label={waiting ? t("friends.withRequests", { count: requests }) : t(`tabs.${tab.name}`)}
              selected={state.index === index}
              waiting={waiting}
              stop={tab.name === "friends" ? friends : null}
              onOpen={() => onOpen(name)}
            />
          </Fragment>
        ) : null;
      })}
    </View>
  );
}
