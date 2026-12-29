import { usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { AppState, Linking, Text, View } from "react-native";
import { FadeOut } from "react-native-reanimated";
import { create } from "zustand";

import { CatHead } from "@/cat";
import { TYPE } from "@/design";
import { MotionView } from "@/motion";

/** The link that the blocker opens the app with. */
const BLOCKED_LINK = /:\/\/blocked\b/;
const EXPIRED_LINK = /[?&]reason=expired\b/;
/** A block opens one of these. */
const BLOCKED_PAGE = /^\/(blocked|challenge)\b/;
/** Until the new page has drawn its own scenery. */
const DRAWS_MS = 350;
/** In case the page never opens. */
const GIVES_UP_MS = 4000;
/** Matches the native blocker overlay icon size. */
const CAT_SIZE = 96;

/** Up from leaving the app. When a block brings it back, it stays up until that page is there. */
export const useCover = create<{ state: "off" | "away" | "blocked"; expired: boolean }>(() => ({
  state: "off",
  expired: false,
}));

const lift = () => useCover.setState({ state: "off", expired: false });

/**
 * Android shows the page that was left open as soon as the app comes back, and the blocker says where to go only
 * after that. Mirrors the native blocker overlay (without mounting an extra background Skia canvas, which draws
 * black on Android) so Home never flashes and the transition into the breath stays seamless.
 */
export function Cover() {
  const { t } = useTranslation();
  const state = useCover((cover) => cover.state);
  const expired = useCover((cover) => cover.expired);
  const arrived = BLOCKED_PAGE.test(usePathname());

  useEffect(() => {
    // Android hands over the link before it says that the app is active.
    const link = Linking.addEventListener("url", ({ url }) => {
      if (BLOCKED_LINK.test(url)) {
        useCover.setState({ state: "blocked", expired: EXPIRED_LINK.test(url) });
      }
    });
    const change = AppState.addEventListener("change", (next) => {
      if (next !== "active") {
        useCover.setState({ state: "away", expired: false });
      } else if (useCover.getState().state === "away") {
        lift();
      }
    });
    return () => {
      link.remove();
      change.remove();
      lift();
    };
  }, []);

  useEffect(() => {
    if (state !== "blocked") {
      return undefined;
    }
    const timer = setTimeout(lift, arrived ? DRAWS_MS : GIVES_UP_MS);
    return () => clearTimeout(timer);
  }, [state, arrived]);

  if (state === "off") {
    return null;
  }
  const blocked = state === "blocked";
  return (
    <MotionView
      // Coming back without a block shows the same page as before, and a fade would only make it flicker.
      exiting={blocked ? FadeOut.duration(180) : undefined}
      accessibilityViewIsModal
      className={`absolute inset-0 items-center justify-center ${blocked ? "bg-night" : "bg-canvas"}`}
    >
      {blocked ? (
        <>
          <StatusBar style="light" />
          <View className="items-center gap-5 px-8">
            <CatHead size={CAT_SIZE} />
            <Text className={`text-center text-night-text ${TYPE.headline}`}>
              {t(expired ? "blocking.breakOver" : "blocking.overlayTitle")}
            </Text>
          </View>
        </>
      ) : null}
    </MotionView>
  );
}
