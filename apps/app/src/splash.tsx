import { hide, setOptions } from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View, useWindowDimensions } from "react-native";
import {
  Easing,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { create } from "zustand";

import { CAT_RATIO, CatHead, MovingCat } from "@/cat";
import { TYPE } from "@/design";
import { EASE, MotionView, Rise } from "@/motion";
import { APP_NAME } from "@/settings";
import { useUpdate } from "@/update";

// Our first frame is the same picture as Android's own splash screen, so there is nothing to fade.
setOptions({ duration: 0 });

/** Until Android's splash screen is really gone. */
const HOLDS_MS = 120;
const PLAYS_MS = 1600;
/** As large as Android shows it before our code runs. Set by `imageWidth` in app.json. */
const HEAD_SIZE = 160;
/** How much of the screen the green block covers. It fills up while an update comes in. */
const LEVEL = { start: 0.41, empty: 0.32, full: 0.56 };

export const useSplash = create(() => ({ shown: true }));

function Scene({
  isPlaying,
  isUpdating,
  progress,
  note,
}: {
  isPlaying: boolean;
  isUpdating: boolean;
  progress?: number;
  note?: string;
}) {
  const { width, height } = useWindowDimensions();
  const catWidth = Math.min(width * 0.78, height * 0.38);
  const wordSize = catWidth * 0.32;
  const filled = LEVEL.empty + (LEVEL.full - LEVEL.empty) * (progress ?? 0);
  const target = !isPlaying ? 0 : isUpdating ? filled : LEVEL.start;

  const level = useSharedValue(0);
  useEffect(() => {
    level.set(withTiming(target, { duration: 420, easing: EASE }));
  }, [level, target]);

  // Android already shows the head. It ducks behind the block, and the whole cat comes back up.
  const duck = useSharedValue(0);
  const hidden = useSharedValue(1);
  useEffect(() => {
    if (isPlaying) {
      duck.set(withTiming(1, { duration: 380, easing: Easing.in(Easing.quad) }));
      hidden.set(withDelay(340, withSpring(0, { duration: 520, dampingRatio: 0.72 })));
    }
  }, [duck, hidden, isPlaying]);

  const blockStyle = useAnimatedStyle(() => ({ transform: [{ translateY: `${-level.get() * 100}%` }] }));
  const headStyle = useAnimatedStyle(() => ({ transform: [{ translateY: duck.get() * height * 0.6 }] }));
  // It stands a little below the edge, so its feet stay hidden when it bounces.
  const catStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (0.05 + hidden.get()) * catWidth * CAT_RATIO }],
  }));

  return (
    <MotionView
      exiting={FadeOut.duration(200)}
      className="absolute inset-0 overflow-hidden bg-night"
      accessibilityViewIsModal
    >
      <StatusBar style="light" />
      <MotionView className="absolute inset-0 items-center justify-center" style={headStyle}>
        <CatHead size={HEAD_SIZE} />
      </MotionView>
      <MotionView className="absolute inset-0" style={blockStyle}>
        {/* The paw reaches out to the right, so the middle of the cat is a little to the left. */}
        <MotionView
          className="absolute bottom-0"
          style={[{ left: (width - catWidth) / 2 + catWidth * 0.05 }, catStyle]}
        >
          <MovingCat
            width={catWidth}
            moving
            arm={isPlaying && !isUpdating ? "wave" : "up"}
            eyes={progress === 1 ? "happy" : "open"}
          />
        </MotionView>
        <View
          className="absolute inset-x-0 top-full h-full items-center bg-brand"
          style={{ paddingTop: height * 0.08 }}
        >
          <Text
            accessibilityRole="header"
            allowFontScaling={false}
            className="font-headline text-on-brand"
            style={{
              fontSize: wordSize,
              lineHeight: wordSize * 1.2,
              letterSpacing: wordSize * -0.035,
              fontVariant: ["tabular-nums"],
            }}
          >
            {progress === undefined ? APP_NAME : `${Math.floor(progress * 100)}%`}
          </Text>
          {note === undefined ? null : (
            <Rise key={note} className="px-6">
              <Text accessibilityLiveRegion="polite" className={`text-center text-on-brand ${TYPE.title}`}>
                {note}
              </Text>
            </Rise>
          )}
        </View>
      </MotionView>
    </MotionView>
  );
}

/**
 * Covers the app each time it starts, until it is up to date. Render it after the navigator: Expo Router keeps
 * Android's own splash screen up until a navigator has mounted.
 */
export function Splash() {
  const { t } = useTranslation();
  const shown = useSplash((state) => state.shown);
  const { isWaiting, isUpdating, progress } = useUpdate();
  const [isPlaying, setIsPlaying] = useState(false);
  const [played, setPlayed] = useState(false);
  const finished = played && !isWaiting;

  useEffect(() => {
    hide();
    const start = setTimeout(() => setIsPlaying(true), HOLDS_MS);
    const end = setTimeout(() => setPlayed(true), HOLDS_MS + PLAYS_MS);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, []);

  useEffect(() => {
    useSplash.setState({ shown: !finished });
  }, [finished]);

  if (!shown) {
    return null;
  }
  // Most checks are over before the cat has finished waving, so only a slow one is mentioned.
  const note = isUpdating ? t("update.downloading") : played && isWaiting ? t("update.checking") : undefined;
  return <Scene isPlaying={isPlaying} isUpdating={isUpdating} progress={progress} note={note} />;
}
