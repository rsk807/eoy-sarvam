import { NavigationBar } from "expo-navigation-bar";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState, StatusBar as NativeStatusBar, View } from "react-native";
import { Keyframe } from "react-native-reanimated";
import { ScopedTheme, Uniwind, useUniwind } from "uniwind";

import { EASE, MotionView } from "@/motion";
import { useSettings } from "@/settings";

// Before the first screen is drawn, so the app never opens in the wrong theme.
Uniwind.setTheme(useSettings.getState().appearance);
useSettings.subscribe(({ appearance }, before) => {
  if (appearance !== before.appearance) {
    Uniwind.setTheme(appearance);
  }
});

/** Before the screens, so a screen that needs other icons can ask for them and win. */
export function SystemBars() {
  const icons = useUniwind().theme === "dark" ? "light" : "dark";
  // Android can recreate the window while the app is away, and its icons then go back to dark.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        // Changing the stack applies the icons again, whichever screen decides them.
        NativeStatusBar.popStackEntry(NativeStatusBar.pushStackEntry({}));
      }
    });
    return () => subscription.remove();
  }, []);
  return (
    <>
      <StatusBar style={icons} />
      <NavigationBar style="auto" />
    </>
  );
}

const FADE = new Keyframe({ 0: { opacity: 1 }, 100: { opacity: 0, easing: EASE } }).duration(350);

/** Lets the old background fade away over the new theme. Invisible the rest of the time. */
export function ThemeFade() {
  const { theme } = useUniwind();
  return (
    <ScopedTheme theme={theme === "dark" ? "light" : "dark"}>
      <MotionView
        key={theme}
        entering={FADE}
        pointerEvents="none"
        className="absolute inset-0"
        style={{ opacity: 0 }}
      >
        <View className="flex-1 bg-canvas" />
      </MotionView>
    </ScopedTheme>
  );
}
