import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";

import { addMinutes } from "@/blocker";
import { buyUnlock, findUnlock, getMe, logWater, takeEmergencyPass, unpairLaptop } from "@/mock/backend";
import type { Purchase } from "@/mock/backend";
import { useSession } from "@/session";
import { pendingUnlock } from "@/settings";

export { CALL_MINUTES, CALL_REWARD, CURRENCIES } from "@/mock/backend";
export type { Currency } from "@/mock/backend";

/** An error whose message can be shown as it is. */
export class FriendlyError extends Error {}

export const messageOf = (error: unknown) =>
  error instanceof FriendlyError ? error.message : "Something went wrong. Try again.";

const fetchMe = async () => {
  const me = await getMe();
  if (!me) {
    await useSession.getState().signOut();
    throw new FriendlyError("You were signed out.");
  }
  return me;
};
export type Me = Awaited<ReturnType<typeof fetchMe>>;

export const useMe = (refetchInterval = 15_000) =>
  useQuery({ queryKey: ["me"], queryFn: fetchMe, refetchInterval });

export const useRefreshMe = () => {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ["me"] });
};

export const useLogWater = () => {
  const refresh = useRefreshMe();
  return useMutation({
    // The key is made once per tap, so a retry cannot count the glass twice.
    mutationFn: logWater,
    retry: 2,
    onSuccess: () => notificationAsync(NotificationFeedbackType.Success),
    onSettled: refresh,
  });
};

/** Delivers minutes that were paid for but never reached the blocker. */
export const recoverUnlock = async () => {
  const key = pendingUnlock.get();
  if (!key) {
    return;
  }
  const unlock = await findUnlock(key);
  if (unlock) {
    await addMinutes(unlock.minutes);
  }
  pendingUnlock.clear();
};

const buyTime = async (purchase: Purchase) => {
  await recoverUnlock();
  const key = randomUUID();
  pendingUnlock.set(key);
  const result = await buyUnlock(key, purchase);
  if (!result.ok) {
    pendingUnlock.clear();
    throw new FriendlyError(
      result.error === "price_changed"
        ? "Your agent's status just changed, and so did the price. Check it and try again."
        : "You don't have enough coins for that.",
    );
  }
  await addMinutes(result.minutes);
  pendingUnlock.clear();
};

export const useBuyTime = () => {
  const refresh = useRefreshMe();
  return useMutation({ mutationFn: buyTime, onSettled: refresh });
};

export const useEmergencyPass = () => {
  const refresh = useRefreshMe();
  return useMutation({
    mutationFn: async () => {
      const pass = await takeEmergencyPass();
      if (!pass) {
        throw new FriendlyError("You already used today's emergency pass.");
      }
      await addMinutes(pass.minutes);
    },
    onSettled: refresh,
  });
};

export const useUnpair = () => {
  const refresh = useRefreshMe();
  return useMutation({ mutationFn: unpairLaptop, onSettled: refresh });
};
