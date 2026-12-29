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

/** Enough for the first frame of a new window, and over before the app has finished opening. */
const REPAINT_MS = 200;

/** Before the screens, so a screen that needs other icons can ask for them and win. */
export function SystemBars() {
  const icons = useUniwind().theme === "dark" ? "light" : "dark";
  // Android draws a new window with dark icons, and with white behind the three navigation buttons. It makes one when
  // the app starts, and sometimes when it comes back.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    // The bar is painted again only when its style is not the one of the last frame.
    const paintBar = () => {
      NavigationBar.setStyle(Uniwind.currentTheme === "dark" ? "dark" : "light");
      timer = setTimeout(
        () => NavigationBar.setStyle(Uniwind.currentTheme === "dark" ? "light" : "dark"),
        REPAINT_MS,
      );
    };
    // After the bar below has set its own style.
    timer = setTimeout(paintBar, REPAINT_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        // Changing the stack applies the icons again, whichever screen decides them.
        NativeStatusBar.popStackEntry(NativeStatusBar.pushStackEntry({}));
        clearTimeout(timer);
        paintBar();
      }
    });
    return () => {
      subscription.remove();
      clearTimeout(timer);
    };
  }, []);
  return (
    <>
      <StatusBar style={icons} />
      <NavigationBar style={icons} />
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
