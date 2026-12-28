import { randomUUID } from "expo-crypto";

import { api } from "@/api";
import type { FamilyCall } from "@/family-calls";
import { claimedCalls } from "@/settings";
import { dayInIndia } from "@/time";

/** Saves a key for each new call before anything is sent, so a lost answer cannot pay twice. Returns the new ones. */
export const claimCalls = (calls: Array<FamilyCall>) => {
  const claimed = claimedCalls.get();
  const fresh = calls.filter(({ id }) => !claimed.some((claim) => claim.id === id));
  if (fresh.length > 0) {
    const today = dayInIndia(Date.now());
    claimedCalls.set([
      // Only calls from today are looked at, so older ones can go once they are paid.
      ...claimed.filter(({ day, earned }) => earned === undefined || day === today),
      ...fresh.map(({ id, endedAt }) => ({ id, key: randomUUID(), day: dayInIndia(endedAt) })),
    ]);
  }
  return fresh;
};

/** Sends the calls the server has not answered for yet, and returns how many. Throws while offline. */
export const sendCalls = async () => {
  const waiting = claimedCalls.get().filter(({ earned }) => earned === undefined);
  for (const { key } of waiting) {
    const response = await api.calls.$post({ json: { key } });
    if (!response.ok) {
      throw new Error(`/calls: ${response.status}`);
    }
    const { earned } = await response.json();
    claimedCalls.set(claimedCalls.get().map((claim) => (claim.key === key ? { ...claim, earned } : claim)));
  }
  return waiting.length;
};

/** What these calls paid together. Undefined while the server has not answered for all of them. */
export const earnedBy = (calls: Array<FamilyCall>) => {
  const claimed = claimedCalls.get();
  let total = 0;
  for (const { id } of calls) {
    const earned = claimed.find((claim) => claim.id === id)?.earned;
    if (earned === undefined) {
      return undefined;
    }
    total += earned;
  }
  return total;
};
