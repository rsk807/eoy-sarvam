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
import {
  AndroidImportance,
  getExactAlarmPermissionsAsync,
  requestExactAlarmPermissionsAsync,
  requestPermissionsAsync,
  setNotificationChannelAsync,
} from "expo-notifications";
import type { TFunction } from "i18next";
import { getI18n } from "react-i18next";

import { watchBreak } from "@/break-warning";
import { syncApps } from "@/locked-apps";
import { APP_NAME } from "@/settings";
import { useTries } from "@/tries";

/**
 * What the blocker shows the next time it covers an app. During a break that is the end of the break. Each call
 * replaces every value. They are kept on the phone, so the lock screen needs no internet and does not wait for the app.
 */
const setWords = (t: TFunction, onBreak: boolean) =>
  configureAndroid({
    overlayTitle: t(onBreak ? "blocking.breakOver" : "blocking.overlayTitle"),
    overlayText: t(onBreak ? "blocking.breakOverText" : "blocking.overlayText"),
    notificationTitle: onBreak ? t("blocking.breakOver") : APP_NAME,
    notificationText: t(onBreak ? "blocking.breakOverText" : "blocking.notificationText"),
    overlayBackgroundColor: "#090B10",
    overlayTitleColor: "#FFFFFF",
    overlayTextColor: "#98A2B3",
  });

/** Call when the app opens, because a break can end while our code is not running. */
export const syncWords = (t: TFunction) => setWords(t, getSecondsLeft() > 0);

export const syncBlocker = (t: TFunction) => {
  syncWords(t);
  syncApps();
  startMonitoring();
  // A break can still be running from before the app was closed.
  watchBreak(getSecondsLeft, getSecondsLeft());
};

export const stopBlocker = () => {
  setBlockedApps([]);
  stopMonitoring();
};

/** Seconds left. They only run down while a blocked app is open. */
export const getSecondsLeft = () => getRemainingUnlockTime();

/** The library replaces the time that is left, so add it back. It only takes whole minutes. */
export const addMinutes = async (minutes: number) => {
  useTries.getState().startBreak();
  const total = Math.ceil(getSecondsLeft() / 60) + minutes;
  await temporaryUnlock(total);
  setWords(getI18n().t, true);
  // The library saves the new time a moment later, so it cannot be read back yet.
  watchBreak(getSecondsLeft, total * 60);
};

export const lockNow = async () => {
  useTries.getState().endBreak();
  setWords(getI18n().t, false);
  await relockApps();
};

export const openApp = (id: string) => {
  openApplication(id);
};

export type Permissions = {
  usage: boolean;
  overlay: boolean;
  notifications: boolean;
  alarms: boolean;
  battery: boolean;
};

export const readPermissions = async (): Promise<Permissions> => {
  const [{ details }, alarms, optimized] = await Promise.all([
    getPermissionStatus(),
    getExactAlarmPermissionsAsync(),
    isBatteryOptimizationEnabledAsync(),
  ]);
  const android = details.platform === "android" ? details : undefined;
  return {
    usage: android?.usageStats ?? false,
    overlay: android?.overlay ?? false,
    notifications: android?.notifications ?? false,
    alarms: alarms.granted,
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
  alarms: async () => {
    await requestExactAlarmPermissionsAsync();
  },
  battery: async () => {
    await startActivityAsync(ActivityAction.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, {
      data: `package:${applicationId}`,
    });
  },
};
