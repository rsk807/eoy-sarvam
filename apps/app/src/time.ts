import { useEffect, useState } from "react";

export const DAY_MS = 24 * 60 * 60_000;
const INDIA_AHEAD_MS = 5.5 * 60 * 60_000;

/** The day in India at that moment, such as 2026-12-26. The server's limits start again at the same midnight. */
export const dayInIndia = (at: number) => new Date(at + INDIA_AHEAD_MS).toISOString().slice(0, 10);

const pad = (value: number) => String(value).padStart(2, "0");

/** 4:18, or 1:04:18 from an hour on. */
export const clockText = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(whole % 60)}` : `${minutes}:${pad(whole % 60)}`;
};

/** 09:42, for a clock that keeps its width. */
export const countdownText = (seconds: number) => clockText(seconds).padStart(5, "0");

/** Reads a value again every second. */
export const useEverySecond = <Value>(read: () => Value) => {
  const [value, setValue] = useState(read);
  useEffect(() => {
    const timer = setInterval(() => setValue(read), 1000);
    return () => clearInterval(timer);
  }, [read]);
  return value;
};

/** The time in milliseconds, kept up to date. */
export const useNow = () => useEverySecond(Date.now);
