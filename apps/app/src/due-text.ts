import { dayText, timeText } from "@/when";

/** 5:00 PM today, or Tomorrow · 10:00 AM, or Sat 27 Dec · 11:00 AM. */
export const dueText = (iso: string) => {
  const date = new Date(iso);
  const day = dayText(date, new Date());
  return day === "Today" ? timeText(date) : `${day} · ${timeText(date)}`;
};
