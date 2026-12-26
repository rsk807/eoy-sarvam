import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import { useIsFocused } from "expo-router";

import { api } from "@/api";
import { FriendlyError } from "@/me";

const fetchFriends = async () => {
  const response = await api.friends.$get();
  if (response.status !== 200) {
    throw new Error(`/friends: ${response.status}`);
  }
  return response.json();
};
export type Friends = Awaited<ReturnType<typeof fetchFriends>>;
export type Friend = Friends["friends"][number];

/** Keeps asking while the screen is open, so a request or an answer shows up by itself. */
export const useFriends = () =>
  useQuery({
    queryKey: ["friends"],
    queryFn: fetchFriends,
    refetchInterval: 15_000,
    subscribed: useIsFocused(),
    gcTime: Infinity,
  });

/** Usernames of friends whose break is running now. The phones need a few seconds to answer. */
export const useBreaks = (enabled: boolean) =>
  useQuery({
    queryKey: ["breaks"],
    queryFn: async () => {
      const response = await api.friends.breaks.$get();
      if (response.status !== 200) {
        throw new Error(`/friends/breaks: ${response.status}`);
      }
      return (await response.json()).onBreak;
    },
    enabled,
    refetchInterval: 10_000,
    subscribed: useIsFocused(),
    // A break that has ended must not still look open.
    gcTime: 0,
  });

const useRefreshFriends = () => {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ["friends"] });
};

export const useAskFriend = () => {
  const refresh = useRefreshFriends();
  return useMutation({
    mutationFn: async (username: string) => {
      const response = await api.friends.$post({ json: { username } });
      if (response.status === 404) {
        throw new FriendlyError(() => `Nobody is called @${username}. Check the spelling.`);
      }
      if (response.status === 422) {
        throw new FriendlyError(() => "That's you. Type a friend's username.");
      }
      if (response.status === 429) {
        throw new FriendlyError(() => "You've asked a lot of people today. Try again tomorrow.");
      }
      if (response.status !== 200) {
        throw new Error(`/friends: ${response.status}`);
      }
      return response.json();
    },
    onSuccess: () => notificationAsync(NotificationFeedbackType.Success),
    onSettled: refresh,
  });
};

export const useAcceptFriend = () => {
  const refresh = useRefreshFriends();
  return useMutation({
    mutationFn: async (username: string) => {
      const response = await api.friends[":username"].accept.$post({ param: { username } });
      if (response.status === 404) {
        throw new FriendlyError(() => `@${username} took the request back.`);
      }
      if (!response.ok) {
        throw new Error(`/friends/accept: ${response.status}`);
      }
    },
    onSuccess: () => notificationAsync(NotificationFeedbackType.Success),
    onSettled: refresh,
  });
};

/** Ends a friendship, says no to a request, or takes one back. */
export const useRemoveFriend = () => {
  const refresh = useRefreshFriends();
  return useMutation({
    mutationFn: async (username: string) => {
      const response = await api.friends[":username"].$delete({ param: { username } });
      if (!response.ok) {
        throw new Error(`/friends/remove: ${response.status}`);
      }
    },
    onSettled: refresh,
  });
};

export const useMuteFriend = () => {
  const refresh = useRefreshFriends();
  return useMutation({
    mutationFn: async ({ username, muted }: { username: string; muted: boolean }) => {
      const response = await api.friends[":username"].mute.$put({ param: { username }, json: { muted } });
      if (!response.ok) {
        throw new Error(`/friends/mute: ${response.status}`);
      }
    },
    onSettled: refresh,
  });
};

export const useSetSharing = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (on: boolean) => {
      const response = await api.sharing.$put({ json: { on } });
      if (!response.ok) {
        throw new Error(`/sharing: ${response.status}`);
      }
    },
    // The account decides whether this phone stays connected.
    onSettled: () =>
      Promise.all(["friends", "me"].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
};
