import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import type { TFunction } from "i18next";

import { api } from "@/api";
import { FriendlyError } from "@/me";

/** One problem of each level, to show how hard it is. */
export const LEVELS = { easy: "47 + 38", medium: "14 × 7", hard: "23 × 17" };
export type Level = keyof typeof LEVELS;
export const isLevel = (value: unknown): value is Level => typeof value === "string" && value in LEVELS;

/** 48.3, or 1:12.4 from a minute on. Rounds down, so 29.98 never looks like it missed a limit of 30. */
export const timeText = (ms: number) => {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const seconds = ((tenths % 600) / 10).toFixed(1);
  return tenths < 600 ? seconds : `${Math.floor(tenths / 600)}:${seconds.padStart(4, "0")}`;
};
/** The same with its unit, which a time with minutes does not need. */
export const timeWithUnit = (ms: number, t: TFunction) =>
  ms < 60_000 ? `${timeText(ms)} ${t("units.sec")}` : timeText(ms);

/** 30 s, 60 s or 2 min. */
export const limitText = (seconds: number, t: TFunction) =>
  seconds >= 120 && seconds % 60 === 0 ? `${seconds / 60} ${t("units.min")}` : `${seconds} ${t("units.sec")}`;

const SPOKEN = [
  ["+", "maths.plus"],
  ["−", "maths.minus"],
  ["×", "maths.times"],
  ["÷", "maths.dividedBy"],
] as const;
/** For screen readers, which skip or misread some of the signs. */
export const spoken = (problem: string, t: TFunction) =>
  problem
    .split(" ")
    .map((part) => {
      const sign = SPOKEN.find(([written]) => written === part);
      return sign ? t(sign[1]) : part;
    })
    .join(" ");

export const useMaths = () =>
  useQuery({
    queryKey: ["maths"],
    queryFn: async () => {
      const response = await api.maths.$get();
      if (response.status !== 200) {
        throw new Error(`/maths: ${response.status}`);
      }
      return response.json();
    },
  });
export type LevelInfo = NonNullable<ReturnType<typeof useMaths>["data"]>["levels"][number];

const startRound = async (json: { key: string; level: Level }) => {
  const response = await api.maths.$post({ json });
  if (response.status === 429) {
    throw new FriendlyError((t) => t("maths.noRounds"));
  }
  if (response.status !== 200) {
    throw new Error(`/maths/start: ${response.status}`);
  }
  return response.json();
};
export type Round = Awaited<ReturnType<typeof startRound>>;

/** The key is made once per round, so trying again cannot use up a second one. */
export const useStartRound = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: startRound,
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["maths"] });
    },
  });
};

export const useFinishRound = (id: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (answers: Array<number | null>) => {
      const response = await api.maths[":id"].finish.$post({ param: { id }, json: { answers } });
      if (response.status !== 200) {
        throw new Error(`/maths/finish: ${response.status}`);
      }
      return response.json();
    },
    retry: 2,
    onSuccess: ({ earned }) =>
      notificationAsync(earned > 0 ? NotificationFeedbackType.Success : NotificationFeedbackType.Warning),
    onSettled: () => {
      for (const key of ["maths", "me", "ranks"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
    },
  });
};
export type RoundResult = NonNullable<ReturnType<typeof useFinishRound>["data"]>;
