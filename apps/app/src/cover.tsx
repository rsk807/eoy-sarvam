import { usePathname } from "expo-router";
import { useEffect } from "react";
import { AppState, Linking } from "react-native";
import { FadeOut } from "react-native-reanimated";
import { create } from "zustand";

import { MotionView } from "@/motion";
import { Scene } from "@/scene";

/** The link that the blocker opens the app with. */
const BLOCKED_LINK = /:\/\/blocked\b/;
/** A block opens one of these. */
const BLOCKED_PAGE = /^\/(blocked|challenge)\b/;
/** Until the new page has drawn its own scenery. */
const DRAWS_MS = 350;
/** In case the page never opens. */
const GIVES_UP_MS = 4000;

/** Up from leaving the app. When a block brings it back, it stays up until that page is there. */
export const useCover = create<{ state: "off" | "away" | "blocked" }>(() => ({ state: "off" }));

const lift = () => useCover.setState({ state: "off" });

/**
 * Android shows the page that was left open as soon as the app comes back, and the blocker says where to go only
 * after that. The scenery hides that page, so Home does not show up in front of the breath.
 */
export function Cover() {
  const state = useCover((cover) => cover.state);
  const arrived = BLOCKED_PAGE.test(usePathname());

  useEffect(() => {
    // Android hands over the link before it says that the app is active.
    const link = Linking.addEventListener("url", ({ url }) => {
      if (BLOCKED_LINK.test(url)) {
        useCover.setState({ state: "blocked" });
      }
    });
    const change = AppState.addEventListener("change", (next) => {
      if (next !== "active") {
        useCover.setState({ state: "away" });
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
  return (
    <MotionView
      // Coming back without a block shows the same page as before, and a fade would only make it flicker.
      exiting={state === "blocked" ? FadeOut.duration(180) : undefined}
      accessibilityViewIsModal
      className="absolute inset-0 bg-canvas"
    >
      <Scene />
    </MotionView>
  );
}
