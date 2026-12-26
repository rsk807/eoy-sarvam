import {
  configureAndroid,
  getPermissionStatus,
  getRemainingUnlockTime,
  openOverlaySettings,
  openUsageStatsSettings,
  relockApps,
  setBlockedApps,
  startMonitoring,
  stopMonitoring,
  temporaryUnlock,
} from "expo-app-blocker";
import { applicationId } from "expo-application";
import { isBatteryOptimizationEnabledAsync } from "expo-battery";
import { ActivityAction, openApplication, startActivityAsync } from "expo-intent-launcher";
import { AndroidImportance, requestPermissionsAsync, setNotificationChannelAsync } from "expo-notifications";
import type { TFunction } from "i18next";

import { APP_NAME, APPS } from "@/settings";

/** The texts are kept on the phone, so the lock screen needs no internet and does not wait for the app. */
export const syncBlocker = (unguarded: ReadonlyArray<string>, t: TFunction) => {
  const guarded = APPS.map((app) => app.id).filter((id) => !unguarded.includes(id));
  configureAndroid({
    overlayTitle: t("blocking.overlayTitle"),
    overlayText: t("blocking.overlayText"),
    notificationTitle: APP_NAME,
    notificationText: t("blocking.notificationText"),
    overlayBackgroundColor: "#090B10",
    overlayTitleColor: "#FFFFFF",
    overlayTextColor: "#98A2B3",
  });
  setBlockedApps(guarded);
  if (guarded.length > 0) {
    startMonitoring();
  } else {
    stopMonitoring();
  }
};

export const stopBlocker = () => {
  setBlockedApps([]);
  stopMonitoring();
};

/** Seconds left. They only run down while a blocked app is open. */
export const getSecondsLeft = () => getRemainingUnlockTime();

/** The library replaces the time that is left, so add it back. It only takes whole minutes. */
export const addMinutes = async (minutes: number) => {
  await temporaryUnlock(Math.ceil(getSecondsLeft() / 60) + minutes);
};

export const lockNow = async () => {
  await relockApps();
};

export const openApp = (id: string) => {
  openApplication(id);
};

export type Permissions = {
  usage: boolean;
  overlay: boolean;
  notifications: boolean;
  battery: boolean;
};

export const readPermissions = async (): Promise<Permissions> => {
  const [{ details }, optimized] = await Promise.all([
    getPermissionStatus(),
    isBatteryOptimizationEnabledAsync(),
  ]);
  const android = details.platform === "android" ? details : undefined;
  return {
    usage: android?.usageStats ?? false,
    overlay: android?.overlay ?? false,
    notifications: android?.notifications ?? false,
    battery: !optimized,
  };
};

export const requestPermission: Record<keyof Permissions, () => Promise<void> | void> = {
  usage: openUsageStatsSettings,
  overlay: openOverlaySettings,
  notifications: async () => {
    // Android 13 only shows the question once a channel exists.
    await setNotificationChannelAsync("default", {
      name: APP_NAME,
      importance: AndroidImportance.DEFAULT,
    });
    const { canAskAgain, granted } = await requestPermissionsAsync();
    if (!granted && !canAskAgain) {
      await startActivityAsync(ActivityAction.APP_NOTIFICATION_SETTINGS, {
        extra: { "android.provider.extra.APP_PACKAGE": applicationId },
      });
    }
  },
  battery: async () => {
    await startActivityAsync(ActivityAction.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, {
      data: `package:${applicationId}`,
    });
  },
};
