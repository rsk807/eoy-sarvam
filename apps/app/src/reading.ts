import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";

import { API_URL, api } from "@/api";
import { FriendlyError } from "@/me";
import { useSession } from "@/session";

export const useChapters = () =>
  useQuery({
    queryKey: ["chapters"],
    queryFn: async () => {
      const response = await api.chapters.$get();
      if (!response.ok) {
        throw new Error("/chapters failed");
      }
      return response.json();
    },
  });

export const useChapter = (id: string) =>
  useQuery({
    queryKey: ["chapter", id],
    queryFn: async () => {
      const response = await api.chapters[":id"].$get({ param: { id } });
      if (response.status !== 200) {
        throw new Error("/chapters/:id failed");
      }
      return response.json();
    },
    staleTime: Infinity,
    // Opening a chapter starts its clock on the server, so always ask again.
    gcTime: 0,
  });

const useRefreshCoins = () => {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ["me"] }),
      client.invalidateQueries({ queryKey: ["chapters"] }),
    ]);
};

export const useFinishChapter = (id: string) => {
  const refresh = useRefreshCoins();
  return useMutation({
    mutationFn: async () => {
      const response = await api.chapters[":id"].finish.$post({ param: { id } });
      if (response.status === 409) {
        const { secondsLeft } = await response.json();
        throw new FriendlyError(`That was quick. Take another ${secondsLeft} seconds with it.`);
      }
      if (response.status !== 200) {
        throw new Error("/finish failed");
      }
      return response.json();
    },
    onSuccess: () => notificationAsync(NotificationFeedbackType.Success),
    onSettled: refresh,
  });
};

export const useQuiz = (id: string) =>
  useQuery({
    queryKey: ["quiz", id],
    queryFn: async () => {
      // Writing and checking new questions can take longer than other requests.
      const init: RequestInit & { timeout: number } = { timeout: 60_000 };
      const response = await api.chapters[":id"].quiz.$get({ param: { id } }, { init });
      if (response.status !== 200) {
        throw new FriendlyError("The quiz isn't ready. Try again in a moment.");
      }
      return response.json();
    },
    staleTime: Infinity,
    retry: false,
  });

export const useAnswerQuiz = (id: string) => {
  const refresh = useRefreshCoins();
  return useMutation({
    mutationFn: async (answers: Array<number>) => {
      const response = await api.chapters[":id"].quiz.$post({ param: { id }, json: { answers } });
      if (response.status !== 200) {
        throw new Error("/quiz failed");
      }
      return response.json();
    },
    onSuccess: ({ passed }) =>
      notificationAsync(passed ? NotificationFeedbackType.Success : NotificationFeedbackType.Warning),
    onSettled: refresh,
  });
};

export const audioSource = (id: string, part: number) => ({
  uri: `${API_URL}/chapters/${id}/audio/${part}`,
  headers: { Authorization: `Bearer ${useSession.getState().token ?? ""}` },
});
