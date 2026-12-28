import {
  checkForUpdateAsync,
  fetchUpdateAsync,
  isEmergencyLaunch,
  isEnabled,
  reloadAsync,
  useUpdates,
} from "expo-updates";
import { useEffect, useState } from "react";

import { useColor } from "@/colors";

const CHECK_TIMEOUT_MS = 4000;
const DOWNLOAD_TIMEOUT_MS = 30_000;
// Stops an update that never sticks from restarting the app forever.
const MAX_RESTARTS = 2;

// After a crashing update, expo-updates starts the version inside the APK. Do not fetch the bad one again.
const canUpdate = !__DEV__ && isEnabled && !isEmergencyLaunch;

const downloadUpdate = async () => {
  const check = await checkForUpdateAsync();
  if (check.isAvailable || check.isRollBackToEmbedded) {
    await fetchUpdateAsync();
  }
};

/** Brings the app up to date when it opens. Until then it has to wait, but never longer than the timeouts. */
export const useUpdate = () => {
  const night = useColor("night");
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
      reloadAsync({ reloadScreenOptions: { backgroundColor: night } }).catch((error: unknown) => {
        console.warn("Could not restart into the update", error);
        setIsOpen(false);
      });
    }
  }, [shouldRestart, night]);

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

  const isUpdating = isOpen && (isDownloading || shouldRestart);
  const progress = shouldRestart ? 1 : downloadProgress;
  return {
    isWaiting: isUpdating || (isOpen && !isSettled),
    isUpdating,
    /** From 0 to 1, once the size is known. */
    progress: isUpdating ? progress : undefined,
  };
};
