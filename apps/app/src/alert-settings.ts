import { createMMKV } from "react-native-mmkv";
import { create } from "zustand";

const storage = createMMKV({ id: "alerts" });

const DEFAULTS = {
  alarmSound: true,
  streakSaver: true,
  hydration: true,
  quietHours: true,
  agentFinished: true,
};
export type AlertSetting = keyof typeof DEFAULTS;

export const STREAK_SAVER_HOUR = 21;
export const HYDRATION_EVERY_HOURS = 2;
/** Priority alarms still ring in between. */
export const QUIET_HOURS = { from: 23, to: 7 };

const read = (key: AlertSetting) => storage.getBoolean(key) ?? DEFAULTS[key];

type AlertSettings = Record<AlertSetting, boolean> & {
  change: (key: AlertSetting, value: boolean) => void;
  reset: () => void;
};

export const useAlertSettings = create<AlertSettings>((set) => ({
  alarmSound: read("alarmSound"),
  streakSaver: read("streakSaver"),
  hydration: read("hydration"),
  quietHours: read("quietHours"),
  agentFinished: read("agentFinished"),
  change: (key, value) => {
    storage.set(key, value);
    set({ [key]: value });
  },
  reset: () => {
    storage.clearAll();
    set(DEFAULTS);
  },
}));
