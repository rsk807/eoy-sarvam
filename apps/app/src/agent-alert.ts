import { isQuietNow, minutesOf } from "@/reminders";
import type { QuietHours } from "@/reminders";

/** What an older alert says about coins may be wrong by now. */
const FRESH_MS = 5 * 60_000;

/** Whether to say now that the agent finished. An alert that cannot be shown is dropped, not saved for later. */
export const shouldAlert = ({
  now,
  endedAt,
  on,
  appOpen,
  quiet,
}: {
  now: number;
  endedAt: number;
  on: boolean;
  /** Home already shows it. */
  appOpen: boolean;
  quiet: QuietHours;
}) => on && !appOpen && now - endedAt <= FRESH_MS && !isQuietNow(minutesOf(new Date(now)), quiet);
