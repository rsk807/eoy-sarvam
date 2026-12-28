import { useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import { api } from "@/api";

const fetchRanks = async (by: "score" | "streak" | "week") => {
  const response = await api.ranks.$get({ query: { by } });
  if (response.status !== 200) {
    throw new Error(`/ranks: ${response.status}`);
  }
  return response.json();
};
export type Board = Parameters<typeof fetchRanks>[0];
export type Ranks = Awaited<ReturnType<typeof fetchRanks>>;
export type Player = Ranks["players"][number];
export type You = NonNullable<Ranks["you"]>;

export const useRanks = (by: Board) =>
  useQuery({
    queryKey: ["ranks", by],
    queryFn: () => fetchRanks(by),
    // Asks again each time the tab is opened, and leaves the server alone while it is hidden.
    subscribed: useIsFocused(),
    // Otherwise the board is forgotten while hidden, and there is nothing to show offline.
    gcTime: Infinity,
  });
