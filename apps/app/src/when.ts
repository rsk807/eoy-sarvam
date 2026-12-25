import { format, isSameDay, isSameYear, subDays } from "date-fns";

export const timeText = (date: Date) => format(date, "h:mm a");

/** Today, Tomorrow, Yesterday, or a date such as Sun 27 Dec. */
export const dayText = (date: Date, now: Date) => {
  if (isSameDay(date, now)) {
    return "Today";
  }
  if (isSameDay(subDays(date, 1), now)) {
    return "Tomorrow";
  }
  if (isSameDay(date, subDays(now, 1))) {
    return "Yesterday";
  }
  return format(date, isSameYear(date, now) ? "EEE d MMM" : "d MMM yyyy");
};
