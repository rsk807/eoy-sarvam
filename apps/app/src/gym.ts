import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { File } from "expo-file-system";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import { useRef } from "react";

import { api } from "@/api";
import type { Language } from "@/languages";
import { FriendlyError } from "@/me";
import { savedGymStatus, useLanguage, useSettings } from "@/settings";
import type { Gym, GymStatus } from "@/settings";
import { clockText, dayInIndia, useNow } from "@/time";

/** The server may ask a second AI model when the first one fails. */
const SLOW: { init: RequestInit & { timeout: number } } = { init: { timeout: 30_000 } };
const KEY = ["gym"];

/** Minutes to aim for. Only the ring uses them, and they never change the coins. */
const TARGETS: Record<Gym["experience"], number> = { Beginner: 30, Intermediate: 45, Pro: 60 };
export const useTargetMinutes = () => TARGETS[useSettings(({ gym }) => gym?.experience) ?? "Beginner"];

/** Every answer takes a moment to arrive. A difference this small would only make the timer jump. */
const JITTER_MS = 3000;

/** When it started on this phone's clock, worked out from how many seconds the server counted. */
const startOf = ({ id, seconds }: { id: string; seconds: number }, known: GymStatus | undefined) => {
  const startedAt = Date.now() - seconds * 1000;
  const before = known?.session;
  return before?.id === id && Math.abs(before.startedAt - startedAt) < JITTER_MS ? before : { id, startedAt };
};

const fetchGym = async ({ signal }: { signal: AbortSignal }): Promise<GymStatus> => {
  const response = await api.gym.$get();
  if (response.status !== 200) {
    throw new Error(`/gym: ${response.status}`);
  }
  const { paidToday, session, ...rules } = await response.json();
  const known = savedGymStatus.get();
  const status = {
    ...rules,
    paidOn: paidToday ? dayInIndia(Date.now()) : null,
    session: session && startOf(session, known),
  };
  // Something was started or ended while this was on its way, so it is out of date.
  if (!signal.aborted) {
    savedGymStatus.set(status);
  }
  return status;
};

/** Shows what the phone remembers until the server answers. */
export const useGym = () =>
  useQuery({
    queryKey: KEY,
    queryFn: fetchGym,
    initialData: savedGymStatus.get,
    initialDataUpdatedAt: 0,
  });

const change = (client: QueryClient, part: Partial<GymStatus>) => {
  const status = client.getQueryData<GymStatus>(KEY);
  if (status) {
    const next = { ...status, ...part };
    savedGymStatus.set(next);
    client.setQueryData(KEY, next);
  }
};

/** Where the session stands right now, by the saved start and not by a counter. */
export const useGymClock = ({ minMinutes, maxMinutes, paidOn, session }: GymStatus) => {
  const now = useNow();
  const seconds = session ? Math.max(0, Math.floor((now - session.startedAt) / 1000)) : 0;
  const over = seconds >= maxMinutes * 60;
  return {
    seconds,
    paidToday: paidOn === dayInIndia(now),
    running: session !== null && !over,
    /** It ran for too long and pays nothing. */
    over: session !== null && over,
    /** Until it is long enough to earn. */
    secondsLeft: Math.max(0, minMinutes * 60 - seconds),
  };
};

export const useStartGym = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await client.cancelQueries({ queryKey: KEY });
      const response = await api.gym.$post();
      if (response.status === 409) {
        throw new FriendlyError((t) => t("gym.tomorrow"));
      }
      if (!response.ok) {
        throw new Error("/gym/start failed");
      }
      return response.json();
    },
    onSuccess: (session) => change(client, { session: startOf(session, undefined) }),
    onError: () => client.invalidateQueries({ queryKey: KEY }),
  });
};

export const useEndGym = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await client.cancelQueries({ queryKey: KEY });
      const response = await api.gym[":id"].$delete({ param: { id } });
      // Gone or paid already also means that nothing is running.
      if (!response.ok && response.status !== 404 && response.status !== 409) {
        throw new Error(`/gym/end: ${response.status}`);
      }
    },
    onSuccess: () => change(client, { session: null }),
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });
};

/** What both checks can answer when there is nothing to check. */
const problemOf = ({ error, secondsLeft }: { error: string; secondsLeft?: number }) =>
  new FriendlyError((t) =>
    error === "too_early" && secondsLeft !== undefined
      ? t("gym.tooEarly", { time: clockText(secondsLeft) })
      : t("gym.gone"),
  );

/** Returns why the words were refused, if they were. */
const sendLog = async (id: string, words: string, language: Language) => {
  const response = await api.gym[":id"].log.$post({ param: { id }, json: { words, language } }, SLOW);
  if (response.status === 200) {
    return undefined;
  }
  if (response.status === 422 || response.status === 409) {
    const problem = await response.json();
    if ("reason" in problem) {
      return problem.reason;
    }
    throw problemOf(problem);
  }
  if (response.status === 404) {
    throw new FriendlyError((t) => t("gym.gone"));
  }
  if (response.status === 429) {
    throw new FriendlyError((t) => t("gym.logLimit"));
  }
  if (response.status === 503) {
    throw new FriendlyError((t) => t("errors.aiDown"));
  }
  throw new Error(`/gym/log: ${response.status}`);
};

const sendPhoto = async (id: string, uri: string, language: Language) => {
  const body = await new File(uri).bytes();
  const response = await api.gym[":id"].photo.$post(
    { param: { id }, query: { language } },
    { init: { ...SLOW.init, body } },
  );
  if (response.status === 200) {
    return response.json();
  }
  if (response.status === 409) {
    throw problemOf(await response.json());
  }
  if (response.status === 404) {
    throw new FriendlyError((t) => t("gym.gone"));
  }
  if (response.status === 429) {
    throw new FriendlyError((t) => t("errors.photoLimit"));
  }
  if (response.status === 503) {
    throw new FriendlyError((t) => t("errors.aiDown"));
  }
  throw new Error(`/gym/photo: ${response.status}`);
};

/** Checks the words and then the photo. Words that were accepted are not checked again with the next photo. */
export const useCheckWorkout = (id: string) => {
  const client = useQueryClient();
  const language = useLanguage();
  const accepted = useRef<string>(undefined);
  return useMutation({
    mutationFn: async ({ words, photo }: { words: string; photo: string }) => {
      if (accepted.current !== words) {
        const reason = await sendLog(id, words, language);
        if (reason !== undefined) {
          return { done: false, about: "words", reason } as const;
        }
        accepted.current = words;
      }
      const result = await sendPhoto(id, photo, language);
      return result.done ? result : ({ done: false, about: "photo", reason: result.reason } as const);
    },
    onSuccess: ({ done }) => {
      if (done) {
        change(client, { session: null, paidOn: dayInIndia(Date.now()) });
      }
      void notificationAsync(done ? NotificationFeedbackType.Success : NotificationFeedbackType.Warning);
    },
    onSettled: () => {
      for (const key of ["gym", "me", "ranks"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
    },
  });
};
