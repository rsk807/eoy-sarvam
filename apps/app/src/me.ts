import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { TFunction } from "i18next";

import { api } from "@/api";
import { addMinutes } from "@/blocker";
import type { BreakMinutes } from "@/break-price";
import { useSession } from "@/session";
import { pendingUnlock, useSettings } from "@/settings";

export const CURRENCIES = ["mind", "health", "strength", "charisma"] as const;
export type Currency = (typeof CURRENCIES)[number];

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
type Newer = "calls" | "rewardMultiplier" | "clothes";
/** An app update can arrive before the API it needs, and then these and the wait for water are missing. */
export type Me = Omit<MeResponse, Newer | "water"> &
  Partial<Pick<MeResponse, Newer>> & {
    water: Omit<WaterResponse, "wait"> & Partial<Pick<WaterResponse, "wait">>;
  };

export const fetchMe = async (): Promise<Me> => {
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

/** Turns a normal reward into what it pays right now, because everything pays more while the agent works. */
export const useReward = () => {
  const times = useMe().data?.rewardMultiplier ?? 1;
  return (coins: number) => coins * times;
};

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
    onSettled: () =>
      Promise.all(["me", "ranks", "week"].map((key) => client.invalidateQueries({ queryKey: [key] }))),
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

type Purchase = {
  minutes: BreakMinutes;
  coins: Array<Currency>;
  /** All coins together, so nobody pays more than the screen showed. */
  expectedCost: number;
};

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

type ClothesOrder = InferRequestType<typeof api.clothes.$post>["json"];

/** Paying again for the same clothes costs nothing, so a retry after a lost answer is safe. */
export const useBuyClothes = () => {
  const refresh = useRefreshMe();
  return useMutation({
    mutationFn: async (order: ClothesOrder) => {
      const response = await api.clothes.$post({ json: order });
      if (response.status === 409) {
        const { error } = await response.json();
        throw new FriendlyError((t) =>
          t(error === "price_changed" ? "errors.priceChanged" : "errors.notEnoughCoins"),
        );
      }
      if (!response.ok) {
        throw new Error(`/clothes: ${response.status}`);
      }
    },
    onSettled: refresh,
  });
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
