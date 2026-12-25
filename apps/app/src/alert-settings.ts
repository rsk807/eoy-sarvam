import { create } from "zustand";

import { ALERT_DEFAULTS, alertStorage, readAlertSetting } from "@/alert-prefs";
import type { AlertSetting } from "@/alert-prefs";
import { cancelNudges, planNudges, reminderPermissions } from "@/reminders";
import { useTodos } from "@/todos";

export { HYDRATION_EVERY_HOURS, QUIET_HOURS, STREAK_SAVER_HOUR } from "@/alert-prefs";
export type { AlertSetting } from "@/alert-prefs";

type AlertSettings = Record<AlertSetting, boolean> & {
  /** Also changes the notifications planned on this phone. Goes back when the phone refuses. */
  change: (key: AlertSetting, value: boolean) => Promise<void>;
  reset: () => Promise<void>;
};

const applyChange = async (key: AlertSetting) => {
  if (key === "alarmSound" || key === "quietHours") {
    await useTodos.getState().replan();
  }
  if (key !== "alarmSound") {
    await planNudges();
  }
};

export const useAlertSettings = create<AlertSettings>((set) => {
  const save = (key: AlertSetting, value: boolean) => {
    alertStorage.set(key, value);
    set({ [key]: value });
  };
  return {
    alarmSound: readAlertSetting("alarmSound"),
    streakSaver: readAlertSetting("streakSaver"),
    hydration: readAlertSetting("hydration"),
    quietHours: readAlertSetting("quietHours"),
    change: async (key, value) => {
      save(key, value);
      try {
        await applyChange(key);
      } catch (error) {
        save(key, !value);
        throw error;
      }
    },
    reset: async () => {
      alertStorage.clearAll();
      set(ALERT_DEFAULTS);
      await cancelNudges();
    },
  };
});

/** Plans the streak and water nudges that are switched on, without asking for a permission. Safe to repeat. */
export const restoreNudges = async () => {
  if ((await reminderPermissions()).notifications) {
    await planNudges();
  }
};
