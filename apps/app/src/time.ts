import { useEffect, useState } from "react";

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

export const minutesText = (seconds: number) => {
  const minutes = Math.round(seconds / 60);
  return minutes < 1 ? "under a minute" : `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
};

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
