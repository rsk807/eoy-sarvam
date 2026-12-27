import { getI18n } from "react-i18next";
import { createWorkletRuntime, scheduleOnRN, scheduleOnRuntime } from "react-native-worklets";

import { warnBreakEnds } from "@/notifications";
import { isQuietNow, minutesOf } from "@/reminders";
import { useSettings } from "@/settings";

const LOOK_MS = 5000;
/** How many seconds are left when the warning comes. */
const WARN_AT = 60;

/**
 * React Native stops its timers while another app is open, and a break only runs down then. This thread keeps its
 * own time.
 */
const clock = createWorkletRuntime({ name: "break-clock" });

const inAMoment = (look: () => void) =>
  scheduleOnRuntime(clock, () => {
    "worklet";
    setTimeout(() => scheduleOnRN(look), LOOK_MS);
  });

/** The break that is being watched. Another one replaces it. */
let current = 0;

/** Says once that a break is about to end. The end is not known before, because leaving a blocked app stops the time. */
export const watchBreak = (readSeconds: () => number, start = readSeconds()) => {
  current += 1;
  const watched = current;
  let before = start;
  const look = () => {
    const left = readSeconds();
    if (watched !== current || left <= 0) {
      return;
    }
    if (left <= WARN_AT && left < before) {
      const { breakWarning, quietHours } = useSettings.getState();
      if (breakWarning && !isQuietNow(minutesOf(new Date()), quietHours)) {
        warnBreakEnds(getI18n().t).catch((error: unknown) => console.error("No break warning:", error));
      }
      return;
    }
    before = left;
    inAMoment(look);
  };
  // One that starts this short needs no warning.
  if (start > WARN_AT) {
    inAMoment(look);
  }
};
