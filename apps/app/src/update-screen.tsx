import {
  checkForUpdateAsync,
  fetchUpdateAsync,
  isEmergencyLaunch,
  isEnabled,
  reloadAsync,
  useUpdates,
} from "expo-updates";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, Text, View } from "react-native";
import {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { useColor } from "@/colors";
import { MotionView } from "@/motion";

import phoneIcon from "../assets/splash-icon.png";

const CHECK_TIMEOUT_MS = 4000;
const DOWNLOAD_TIMEOUT_MS = 30_000;
// Stops an update that never sticks from restarting the app forever.
const MAX_RESTARTS = 2;
const BAR_WIDTH = 240;
const GLIDER_WIDTH = 72;

// After a crashing update, expo-updates starts the version inside the APK. Do not fetch the bad one again.
const canUpdate = !__DEV__ && isEnabled && !isEmergencyLaunch;

const downloadUpdate = async () => {
  const check = await checkForUpdateAsync();
  if (check.isAvailable || check.isRollBackToEmbedded) {
    await fetchUpdateAsync();
  }
};

function UpdateProgress({ progress }: { progress: number | undefined }) {
  const glide = useSharedValue(0);
  const fill = useSharedValue(0);

  useEffect(() => {
    glide.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1));
    return () => {
      cancelAnimation(glide);
    };
  }, [glide]);

  useEffect(() => {
    fill.set(withTiming(progress ?? 0, { duration: 300 }));
  }, [fill, progress]);

  const gliderStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: glide.get() * (BAR_WIDTH + GLIDER_WIDTH) - GLIDER_WIDTH }],
  }));
  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (fill.get() - 1) * BAR_WIDTH }],
  }));

  return (
    <View className="h-2 overflow-hidden rounded-full bg-sand" style={{ width: BAR_WIDTH }}>
      {progress === undefined ? (
        <MotionView className="h-full rounded-full bg-mind" style={[{ width: GLIDER_WIDTH }, gliderStyle]} />
      ) : (
        <MotionView className="h-full rounded-full bg-mind" style={[{ width: BAR_WIDTH }, fillStyle]} />
      )}
    </View>
  );
}

/**
 * Covers the app when it opens, until it is up to date. Render it after the navigator: Expo Router keeps
 * the splash screen up until a navigator has mounted.
 */
export function UpdateScreen() {
  const { t } = useTranslation();
  const canvas = useColor("canvas");
  const [isOpen, setIsOpen] = useState(canUpdate);
  const [isSettled, setIsSettled] = useState(false);
  // These also cover the check that expo-updates starts by itself at launch.
  const { downloadProgress, isDownloading, isUpdatePending, restartCount } = useUpdates();
  const shouldRestart = isOpen && isUpdatePending && restartCount < MAX_RESTARTS;

  useEffect(() => {
    if (!canUpdate) {
      return;
    }
    downloadUpdate()
      .catch((error: unknown) => {
        // Usually offline. Open the version we have.
        console.warn("Update failed", error);
      })
      .finally(() => {
        setIsSettled(true);
      });
  }, []);

  useEffect(() => {
    if (shouldRestart) {
      reloadAsync({ reloadScreenOptions: { backgroundColor: canvas } }).catch((error: unknown) => {
        console.warn("Could not restart into the update", error);
        setIsOpen(false);
      });
    }
  }, [shouldRestart, canvas]);

  // Slow network: open the app. A download that finishes later is used at the next start, so it never
  // interrupts anyone.
  useEffect(() => {
    const timer = setTimeout(
      () => {
        setIsOpen(false);
      },
      isDownloading || shouldRestart ? DOWNLOAD_TIMEOUT_MS : CHECK_TIMEOUT_MS,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [isDownloading, shouldRestart]);

  if (!isOpen || (isSettled && !isDownloading && !shouldRestart)) {
    return null;
  }
  const isUpdating = isDownloading || shouldRestart;
  const progress = isUpdating && downloadProgress ? downloadProgress : undefined;
  return (
    <View className="absolute inset-0 items-center justify-center gap-6 bg-canvas">
      <Image source={phoneIcon} style={{ width: 140, height: 140 }} accessible={false} />
      <Text className="px-8 text-center font-headline text-xl text-ink" accessibilityLiveRegion="polite">
        {t(isUpdating ? "update.downloading" : "update.checking")}
      </Text>
      <UpdateProgress progress={progress} />
      <Text className="font-body text-base text-ink-soft" style={{ fontVariant: ["tabular-nums"] }}>
        {progress === undefined ? t("update.moment") : `${Math.floor(progress * 100)}%`}
      </Text>
    </View>
  );
}
