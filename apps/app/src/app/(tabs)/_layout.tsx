import { Tabs } from "expo-router";
import type { BottomTabNavigationOptions } from "expo-router/js-tabs";
import { forwardRef, useEffect, useState } from "react";
import type { ComponentRef } from "react";
import { Easing, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { ScreenContext } from "react-native-screens";
import type { ScreenProps } from "react-native-screens";

import { useColor } from "@/colors";
import { useFriends } from "@/friends";
import { TabBar } from "@/tab-bar";

/** How far a page travels, in the direction of the tab. */
const TRAVEL = 40;

/**
 * The old page is gone by the halfway point, which is when the new one appears, so their text never overlaps.
 * Progress is 0 for the open tab, -1 to its left and 1 to its right.
 */
const SLIDE: BottomTabNavigationOptions = {
  transitionSpec: {
    animation: "timing",
    config: { duration: 240, easing: Easing.bezier(0.22, 1, 0.36, 1) },
  },
  sceneStyleInterpolator: ({ current: { progress } }) => ({
    sceneStyle: {
      opacity: progress.interpolate({
        inputRange: [-0.5, 0, 0.5],
        outputRange: [0, 1, 0],
        extrapolate: "clamp",
      }),
      transform: [
        { translateX: progress.interpolate({ inputRange: [-1, 1], outputRange: [-TRAVEL, TRAVEL] }) },
      ],
    },
  }),
};

const HIDDEN = 0;
const OPEN = 2;

/**
 * Keeps a hidden tab in the window. Otherwise Android takes it out and draws all of it again when it opens, which
 * stopped every animation for a tenth of a second.
 */
const TabScene = forwardRef<ComponentRef<typeof View>, ScreenProps>(function TabScene(
  { activityState, children },
  ref,
) {
  return (
    <View
      ref={ref}
      collapsable={false}
      pointerEvents={activityState === OPEN ? "auto" : "none"}
      style={[StyleSheet.absoluteFill, { opacity: activityState === HIDDEN ? 0 : 1 }]}
    >
      {children}
    </View>
  );
});

const HOME_SETTLES_MS = 1500;
const NEXT_TAB_MS = 400;
const OTHER_TABS = 3;

/** How many of the other tabs to have ready. They are built one by one, so the first tap on one is as fast as the next. */
const useTabsReady = () => {
  const [ready, setReady] = useState(0);
  useEffect(() => {
    if (ready === OTHER_TABS) {
      return undefined;
    }
    const timer = setTimeout(() => setReady(ready + 1), ready === 0 ? HOME_SETTLES_MS : NEXT_TAB_MS);
    return () => clearTimeout(timer);
  }, [ready]);
  return ready;
};

export default function TabsLayout() {
  const canvas = useColor("canvas");
  const reducedMotion = useReducedMotion();
  const ready = useTabsReady();
  // That tab decides which of its pages comes first when it is built.
  const { isSuccess: friendsLoaded } = useFriends(false);
  return (
    <ScreenContext.Provider value={TabScene}>
      <Tabs
        detachInactiveScreens={false}
        tabBar={({ state, descriptors }) => (
          <TabBar
            state={state}
            onOpen={(name) => {
              const open = state.routes[state.index];
              // The normal way queues it first, and that draws the whole app once more before the tab opens.
              if (open) {
                descriptors[open.key]?.navigation.dispatchSync({ type: "NAVIGATE", payload: { name } });
              }
            }}
          />
        )}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: canvas },
          ...(reducedMotion ? null : SLIDE),
        }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="tasks" options={{ lazy: ready < 1 }} />
        <Tabs.Screen name="friends" options={{ lazy: ready < 2 || !friendsLoaded }} />
        <Tabs.Screen name="profile" options={{ lazy: ready < OTHER_TABS }} />
      </Tabs>
    </ScreenContext.Provider>
  );
}
