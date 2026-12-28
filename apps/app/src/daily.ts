import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import { useIsFocused } from "expo-router";
import { useEffect } from "react";

import { api } from "@/api";
import { dayInIndia, useEverySecond } from "@/time";

/** Under "me", so everything that refreshes the coins also ticks off the tasks. */
const KEY = ["me", "daily"];

const fetchDaily = async () => {
  const response = await api.daily.$get();
  if (response.status !== 200) {
    throw new Error(`/daily: ${response.status}`);
  }
  return response.json();
};
export type Daily = Awaited<ReturnType<typeof fetchDaily>>;
export type DailyTask = Daily["tasks"][number];

export const isDone = ({ done, target }: DailyTask) => done >= target;

const readToday = () => dayInIndia(Date.now());

/** Today's tasks. New ones load when midnight passes while the screen is open. */
export const useDaily = () => {
  const query = useQuery({ queryKey: KEY, queryFn: fetchDaily, gcTime: Infinity });
  const { refetch } = query;
  const loadedDay = query.data?.day;
  const today = useEverySecond(readToday);
  useEffect(() => {
    if (loadedDay !== undefined && loadedDay !== today) {
      void refetch();
    }
  }, [loadedDay, today, refetch]);
  return query;
};

/** Collects the bonus as soon as all tasks are done. After a failure it tries again the next time the screen opens. */
export const useDailyBonus = (daily: Daily) => {
  const client = useQueryClient();
  const focused = useIsFocused();
  const ready = !daily.bonus.paid && daily.tasks.every(isDone);
  const { mutate, isError } = useMutation({
    mutationFn: async () => {
      const { status }: { status: number } = await api.daily.bonus.$post();
      // Midnight passed, so these were yesterday's tasks. The new ones load below.
      if (status === 409) {
        return false;
      }
      if (status !== 200) {
        throw new Error(`/daily/bonus: ${status}`);
      }
      return true;
    },
    retry: 2,
    onSuccess: (paid) => (paid ? notificationAsync(NotificationFeedbackType.Success) : undefined),
    onSettled: () => {
      for (const key of ["me", "ranks"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
    },
  });
  useEffect(() => {
    if (ready && focused) {
      mutate();
    }
  }, [ready, focused, mutate]);
  return { failed: ready && isError };
};
