import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";

import { FriendlyError } from "@/me";
import { answerQuiz, finishChapter, getQuiz, listChapters, openChapter } from "@/mock/backend";

export const useChapters = () => useQuery({ queryKey: ["chapters"], queryFn: listChapters });

export const useChapter = (id: string) =>
  useQuery({
    queryKey: ["chapter", id],
    queryFn: () => openChapter(id),
    staleTime: Infinity,
    // Opening a chapter starts its clock, so always ask again.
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
      const result = await finishChapter(id);
      if (!result.ok) {
        throw new FriendlyError(`That was quick. Take another ${result.secondsLeft} seconds with it.`);
      }
      return result;
    },
    onSuccess: () => notificationAsync(NotificationFeedbackType.Success),
    onSettled: refresh,
  });
};

export const useQuiz = (id: string) =>
  useQuery({ queryKey: ["quiz", id], queryFn: () => getQuiz(id), staleTime: Infinity, retry: false });

export const useAnswerQuiz = (id: string) => {
  const refresh = useRefreshCoins();
  return useMutation({
    mutationFn: (answers: Array<number>) => answerQuiz(id, answers),
    onSuccess: ({ passed }) =>
      notificationAsync(passed ? NotificationFeedbackType.Success : NotificationFeedbackType.Warning),
    onSettled: refresh,
  });
};
