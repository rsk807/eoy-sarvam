import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";

import { api } from "@/api";
import { addMinutes } from "@/blocker";
import { useSession } from "@/session";
import { pendingUnlock } from "@/settings";

export const CURRENCIES = ["mind", "health", "strength", "charisma"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** The lengths of a break that can be bought, in minutes. */
export const BREAKS = [5, 10] as const;
export type BreakMinutes = (typeof BREAKS)[number];

/** An error whose message can be shown as it is. */
export class FriendlyError extends Error {}

export const messageOf = (error: unknown) =>
  error instanceof FriendlyError
    ? error.message
    : "Can't reach the server. Check your connection and try again.";

const fetchMe = async () => {
  const response = await api.me.$get();
  if (response.status === 401) {
    await useSession.getState().signOut();
    throw new FriendlyError("You were signed out.");
  }
  if (!response.ok) {
    throw new Error(`/me: ${response.status}`);
  }
  return response.json();
};
export type Me = Awaited<ReturnType<typeof fetchMe>>;

export const useMe = (refetchInterval = 15_000) =>
  useQuery({ queryKey: ["me"], queryFn: fetchMe, refetchInterval });

const useRefreshMe = () => {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ["me"] });
};

export const useLogWater = () => {
  const client = useQueryClient();
  return useMutation({
    // The key is made once per tap, so a retry cannot count the glass twice.
    mutationFn: async (key: string) => {
      const response = await api.water.$post({ json: { key } });
      if (!response.ok) {
        throw new Error(`/water: ${response.status}`);
      }
      return response.json();
    },
    retry: 2,
    onSuccess: () => notificationAsync(NotificationFeedbackType.Success),
    onSettled: () => Promise.all(["me", "ranks"].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
};

/** Delivers minutes that were paid for but never reached the phone. Throws while offline. */
export const recoverUnlock = async () => {
  const key = pendingUnlock.get();
  if (!key) {
    return;
  }
  const response = await api.unlocks[":key"].$get({ param: { key } });
  if (response.status === 200) {
    const { minutes } = await response.json();
    await addMinutes(minutes);
  } else if (response.status !== 404) {
    throw new Error("/unlocks failed");
  }
  pendingUnlock.clear();
};

/** What a break costs in one kind of coin right now. */
export const costOf = (me: Me, currency: Currency, minutes: BreakMinutes) =>
  me.prices[currency] * (minutes / BREAKS[0]) * me.priceMultiplier;

/** The longest break that one kind of coin pays for. Undefined when none does. */
export const longestBreak = (me: Me) =>
  BREAKS.findLast((minutes) =>
    CURRENCIES.some((currency) => me.balances[currency] >= costOf(me, currency, minutes)),
  );

type Purchase = { currency: Currency; minutes: BreakMinutes; expectedCost: number };

const buyTime = async (purchase: Purchase) => {
  await recoverUnlock();
  const key = randomUUID();
  pendingUnlock.set(key);
  const response = await api.unlocks.$post({ json: { ...purchase, key } });
  if (response.status === 409) {
    pendingUnlock.clear();
    const { error } = await response.json();
    throw new FriendlyError(
      error === "price_changed"
        ? "Your agent's status just changed, and so did the price. Check it and try again."
        : "You don't have enough coins for that.",
    );
  }
  if (!response.ok) {
    throw new Error("/unlocks failed");
  }
  const { minutes } = await response.json();
  await addMinutes(minutes);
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
      const response = await api["emergency-pass"].$post();
      if (response.status === 409) {
        throw new FriendlyError("You already used today's emergency pass.");
      }
      if (!response.ok) {
        throw new Error("/emergency-pass failed");
      }
      await addMinutes((await response.json()).minutes);
    },
    onSettled: refresh,
  });
};

export const useUnpair = () => {
  const refresh = useRefreshMe();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.laptops[":id"].$delete({ param: { id } });
      if (!response.ok) {
        throw new Error(`/laptops: ${response.status}`);
      }
    },
    onSettled: refresh,
  });
};
