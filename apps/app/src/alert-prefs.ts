import { createMMKV } from "react-native-mmkv";

export const alertStorage = createMMKV({ id: "alerts" });

export const ALERT_DEFAULTS = {
  alarmSound: true,
  streakSaver: true,
  hydration: true,
  quietHours: true,
};
export type AlertSetting = keyof typeof ALERT_DEFAULTS;

export const STREAK_SAVER_HOUR = 21;
export const HYDRATION_EVERY_HOURS = 2;
/** Priority alarms still ring in between. */
export const QUIET_HOURS = { from: 23, to: 7 };

const isQuietHour = (hour: number) => hour >= QUIET_HOURS.from || hour < QUIET_HOURS.to;

export const readAlertSetting = (key: AlertSetting) => alertStorage.getBoolean(key) ?? ALERT_DEFAULTS[key];

/** Whether a reminder at this hour should come without a sound. */
export const isSilenced = (hour: number) => readAlertSetting("quietHours") && isQuietHour(hour);

/** Every hour of the day that could get a water nudge, counted from the end of the quiet hours. */
export const HYDRATION_SLOTS = Array.from(
  { length: 24 / HYDRATION_EVERY_HOURS },
  (_, index) => (QUIET_HOURS.to + (index + 1) * HYDRATION_EVERY_HOURS) % 24,
);
