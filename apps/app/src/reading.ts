import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import { createMMKV } from "react-native-mmkv";
import { z } from "zod";
import { create } from "zustand";

import { API_URL, api } from "@/api";
import { FriendlyError } from "@/me";
import { RETIRED } from "@/mock/books";
import { ROME } from "@/mock/rome";
import { useSession } from "@/session";

const storage = createMMKV({ id: "reading" });
const progressSchema = z.record(z.string(), z.number());

const dayOf = (date: Date) => format(date, "yyyy-MM-dd");

type ReadingProgress = {
  /** How far each chapter was scrolled, from 0 to 1. Kept on this phone. */
  progress: z.infer<typeof progressSchema>;
  save: (id: string, progress: number) => void;
  /** The day the chapter that only this app knows was last finished. */
  romeReadOn: string | undefined;
  finishRome: () => void;
  reset: () => void;
};

export const useReadingProgress = create<ReadingProgress>((set, get) => ({
  progress: progressSchema.parse(JSON.parse(storage.getString("progress") ?? "{}")),
  save: (id, value) => {
    const progress = { ...get().progress, [id]: value };
    storage.set("progress", JSON.stringify(progress));
    set({ progress });
  },
  romeReadOn: storage.getString("romeReadOn"),
  finishRome: () => {
    const today = dayOf(new Date());
    storage.set("romeReadOn", today);
    set({ romeReadOn: today });
    get().save(ROME.id, 0);
  },
  reset: () => {
    storage.clearAll();
    set({ progress: {}, romeReadOn: undefined });
  },
}));

/** The library, with the chapter about the meme first. */
export const useChapters = () => {
  const romeReadOn = useReadingProgress((state) => state.romeReadOn);
  return useQuery({
    queryKey: ["chapters"],
    queryFn: async () => {
      const response = await api.chapters.$get();
      if (!response.ok) {
        throw new Error("/chapters failed");
      }
      return response.json();
    },
    select: (chapters) => {
      const { id, title, author, chapter, minutes } = ROME;
      const rome = { id, title, author, chapter, minutes, readToday: romeReadOn === dayOf(new Date()) };
      return [rome, ...chapters.filter((known) => !RETIRED.includes(known.id))];
    },
  });
};

export const useChapter = (id: string) =>
  useQuery({
    queryKey: ["chapter", id],
    queryFn: async () => {
      if (id === ROME.id) {
        return ROME;
      }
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

export type Chapter = NonNullable<ReturnType<typeof useChapters>["data"]>[number];

/** The first chapter that has not been read today. */
export const todaysPick = (chapters: Array<Chapter>) =>
  chapters.find(({ readToday }) => !readToday) ?? chapters[0];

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
