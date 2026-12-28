import { Tabs } from "expo-router";
import type { BottomTabNavigationOptions } from "expo-router/js-tabs";
import { Easing } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { useColor } from "@/colors";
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
    config: { duration: 320, easing: Easing.bezier(0.22, 1, 0.36, 1) },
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

export default function TabsLayout() {
  const canvas = useColor("canvas");
  const reducedMotion = useReducedMotion();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: canvas },
        ...(reducedMotion ? null : SLIDE),
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="tasks" />
      <Tabs.Screen name="friends" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
