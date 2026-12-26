import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { applicationId } from "expo-application";
import { File } from "expo-file-system";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import { router } from "expo-router";

import { api } from "@/api";
import { addMinutes, getSecondsLeft, lockNow, openApp } from "@/blocker";
import { FriendlyError } from "@/me";
import { lastBlocked, useSettings } from "@/settings";
import type { HeldBreak } from "@/settings";

/** The server may ask a second AI model when the first one fails. */
const SLOW: { init: RequestInit & { timeout: number } } = { init: { timeout: 30_000 } };
/** Skipping also works offline, so it does not wait long for the server. */
const QUICK: { init: RequestInit & { timeout: number } } = { init: { timeout: 5000 } };

const AI_DOWN = "The AI isn't answering right now. Try again in a moment.";
const PHOTO_LIMIT = "You've used today's photo checks. They reset at midnight.";

/** The blocker counts in whole minutes. */
const MINUTE = 60;

/** What comes back of a paused break, in minutes. */
export const minutesBack = (seconds: number) => {
  const half = seconds / 2;
  return {
    done: Math.ceil(seconds / MINUTE),
    /** Zero when half is under a minute. Then the server ends the break after a few seconds. */
    skipped: half < MINUTE ? 0 : Math.round(half / MINUTE),
  };
};

/** Forgets the paused break first, so it cannot be given back twice. */
const giveBack = async (id: string, minutes: number) => {
  const { heldBreak, setHeldBreak } = useSettings.getState();
  if (heldBreak?.id !== id) {
    return;
  }
  setHeldBreak(undefined);
  if (minutes > 0) {
    await addMinutes(minutes);
  }
};

/**
 * Covers the app that is open. A lock alone does not, because the blocker then forgets which app is in front,
 * so our own app has to come forward.
 */
const interrupt = async (show: () => void) => {
  await lockNow();
  show();
  openApp(applicationId ?? "");
};

export const openChallenge = (id: string) => router.navigate({ pathname: "/challenge/[id]", params: { id } });

/** Pauses the break and shows the challenge. Returns whether it did, because the sender hears about it. */
export const holdBreak = async (challenge: Omit<HeldBreak, "seconds">) => {
  const { heldBreak, setHeldBreak } = useSettings.getState();
  if (heldBreak) {
    return heldBreak.id === challenge.id;
  }
  const seconds = getSecondsLeft();
  if (seconds <= 0) {
    return false;
  }
  setHeldBreak({ ...challenge, seconds });
  try {
    await interrupt(() => openChallenge(challenge.id));
  } catch {
    // Android would not bring the app forward, so the break goes on as if nothing came.
    await giveBack(challenge.id, minutesBack(seconds).done);
    return false;
  }
  return true;
};

/** The last seconds after a skipped challenge are over. */
export const endBreak = async () => {
  const seconds = getSecondsLeft();
  // It ran out already, or more was bought in the meantime.
  if (seconds <= 0 || seconds > MINUTE) {
    return;
  }
  // They never went back to a blocked app, so there is nothing to cover.
  if (seconds === MINUTE) {
    await lockNow();
    return;
  }
  await interrupt(() => router.navigate({ pathname: "/blocked", params: { reason: "expired" } }));
};

/**
 * Goes back to the app that the break is for. Android closes our screen when it is only put away, and then no
 * challenge can arrive.
 */
export const continueBreak = () => {
  const app = lastBlocked.get();
  if (app) {
    router.dismissTo("/");
    openApp(app);
  } else {
    router.replace("/unlocked");
  }
};

const fetchStatus = async (id: string) => {
  const response = await api.challenges[":id"].$get({ param: { id } });
  if (response.status === 404) {
    // The server never heard that it arrived, and took it back.
    return "gone" as const;
  }
  if (response.status !== 200) {
    throw new Error(`/challenges: ${response.status}`);
  }
  return (await response.json()).status;
};

/** Asks how it stands, because midnight ends it, and the answer to a photo can get lost. */
export const useChallengeStatus = (id: string) =>
  useQuery({ queryKey: ["challenge", id], queryFn: () => fetchStatus(id), staleTime: 0 });

/** Gives the time back once the server says that it is over. Returns the minutes. */
export const settle = async (held: HeldBreak, status: "done" | "skipped" | "gone") => {
  const back = minutesBack(held.seconds);
  const minutes = status === "skipped" ? back.skipped : back.done;
  await giveBack(held.id, minutes);
  return minutes;
};

/** Calls back before the time comes back, because that takes the challenge off the screen. */
export const useSkip = (held: HeldBreak, onLeaving: () => void) => {
  const client = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: async () => {
      const ends = minutesBack(held.seconds).skipped === 0;
      const status = await api.challenges[":id"].skip
        .$post({ param: { id: held.id }, json: { ends } }, QUICK)
        .then(async (response) => (response.status === 200 ? (await response.json()).status : undefined))
        // Without the server the time still has to come back, and midnight tells the sender.
        .catch(() => undefined);
      onLeaving();
      if (status === "skipped" && ends) {
        // The server ends this after a few seconds. If the connection drops, it runs out by itself.
        await giveBack(held.id, 1);
        return 1;
      }
      return settle(held, status === "done" ? "done" : "skipped");
    },
    onSuccess: (minutes) => {
      if (minutes > 0) {
        continueBreak();
      } else {
        router.replace({ pathname: "/blocked", params: { reason: "expired" } });
      }
      void client.invalidateQueries({ queryKey: ["me"] });
    },
  });
};

/** Calls back before the time comes back, because that takes the camera off the screen. */
export const useProveChallenge = (held: HeldBreak, onDone: (earned: number) => void) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (uri: string) => {
      const body = await new File(uri).bytes();
      const response = await api.challenges[":id"].photo.$post(
        { param: { id: held.id } },
        { init: { ...SLOW.init, body } },
      );
      if (response.status === 200) {
        return response.json();
      }
      if (response.status === 429) {
        throw new FriendlyError(() => PHOTO_LIMIT);
      }
      if (response.status === 503) {
        throw new FriendlyError(() => AI_DOWN);
      }
      if (response.status === 404 || response.status === 409) {
        void client.invalidateQueries({ queryKey: ["challenge", held.id] });
        throw new FriendlyError(() => "This challenge is over.");
      }
      throw new Error(`/challenges/photo: ${response.status}`);
    },
    onSuccess: async (verdict) => {
      if (verdict.done) {
        onDone(verdict.earned);
        await settle(held, "done");
      }
      await notificationAsync(
        verdict.done ? NotificationFeedbackType.Success : NotificationFeedbackType.Warning,
      );
    },
    onSettled: () => {
      for (const key of ["me", "ranks"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
    },
  });
};

const fetchIdeas = async () => {
  const response = await api.challenges.$get();
  if (response.status !== 200) {
    throw new Error(`/challenges: ${response.status}`);
  }
  return response.json();
};
export type Idea = Awaited<ReturnType<typeof fetchIdeas>>["ideas"][number];

export const useIdeas = () => useQuery({ queryKey: ["ideas"], queryFn: fetchIdeas, staleTime: Infinity });

/** The key is made once per tap, so a retry cannot send it twice. */
type Sending = { key: string; username: string } & ({ idea: Idea["id"] } | { words: string });

const sendChallenge = async (json: Sending) => {
  const response = await api.challenges.$post({ json }, SLOW);
  if (response.status === 200) {
    return response.json();
  }
  if (response.status === 503) {
    throw new FriendlyError(() => AI_DOWN);
  }
  if (response.status === 404) {
    throw new FriendlyError(() => `You and @${json.username} aren't friends any more.`);
  }
  if (response.status === 409) {
    const problem = await response.json();
    throw new FriendlyError(() =>
      problem.error === "already_challenged"
        ? `Someone already challenged @${json.username} on this break.`
        : `@${json.username} isn't on a break any more.`,
    );
  }
  if (response.status === 422) {
    const problem = await response.json();
    throw new FriendlyError(() => ("reason" in problem ? problem.reason : AI_DOWN));
  }
  if (response.status === 429) {
    const problem = await response.json();
    throw new FriendlyError(() =>
      problem.error === "ai_limit"
        ? "You've used today's AI help. Pick a ready-made challenge."
        : `That's all your challenges for @${json.username} today.`,
    );
  }
  throw new Error(`/challenges: ${response.status}`);
};

export const useSendChallenge = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: sendChallenge,
    retry: (failures, error) => failures < 2 && !(error instanceof FriendlyError),
    onSuccess: () => notificationAsync(NotificationFeedbackType.Success),
    onSettled: () => {
      for (const key of ["friends", "breaks"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
    },
  });
};
