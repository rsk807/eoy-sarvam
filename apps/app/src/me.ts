import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import type { InferResponseType } from "hono/client";
import type { TFunction } from "i18next";

import { api } from "@/api";
import { addMinutes } from "@/blocker";
import { useSession } from "@/session";
import { pendingUnlock, useSettings } from "@/settings";

export const CURRENCIES = ["mind", "health", "strength", "charisma"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** The lengths of a break that can be bought, in minutes. */
export const BREAKS = [5, 10] as const;
export type BreakMinutes = (typeof BREAKS)[number];

/** An error that explains itself. It is put into words when it is shown, in the language of that moment. */
export class FriendlyError extends Error {
  constructor(
    readonly text: (t: TFunction) => string,
    options?: ErrorOptions,
  ) {
    super("This error has a text for the user", options);
  }
}

export const messageOf = (error: unknown, t: TFunction) =>
  error instanceof FriendlyError ? error.text(t) : t("errors.offline");

type MeResponse = InferResponseType<typeof api.me.$get, 200>;
type WaterResponse = MeResponse["water"];
/** An app update can arrive before the API it needs, and then `calls` and the wait for water are missing. */
export type Me = Omit<MeResponse, "calls" | "water"> &
  Partial<Pick<MeResponse, "calls">> & {
    water: Omit<WaterResponse, "wait"> & Partial<Pick<WaterResponse, "wait">>;
  };

const fetchMe = async (): Promise<Me> => {
  const response = await api.me.$get();
  if (response.status === 401) {
    await useSession.getState().signOut();
    throw new FriendlyError((t) => t("errors.signedOut"));
  }
  if (!response.ok) {
    throw new Error(`/me: ${response.status}`);
  }
  return response.json();
};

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
      if (response.status === 429) {
        throw new FriendlyError((t) => t("errors.glassTooSoon"));
      }
      if (!response.ok) {
        throw new Error(`/water: ${response.status}`);
      }
      return response.json();
    },
    retry: (tries, error) => tries < 2 && !(error instanceof FriendlyError),
    onSuccess: ({ glasses }) => {
      // From this answer and not from the refresh after it, or the next glass could be added until that arrives.
      client.setQueryData<Me>(["me"], (me) => {
        if (!me?.water.wait) {
          return me;
        }
        const { seconds } = me.water.wait;
        return { ...me, water: { ...me.water, glasses, wait: { seconds, left: seconds } } };
      });
      useSettings.getState().setLastGlassAt(Date.now());
      return notificationAsync(NotificationFeedbackType.Success);
    },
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
    throw new FriendlyError((t) =>
      t(error === "price_changed" ? "errors.priceChanged" : "errors.notEnoughCoins"),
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
        throw new FriendlyError((t) => t("errors.emergencyUsed"));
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
