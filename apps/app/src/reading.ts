import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import { createMMKV } from "react-native-mmkv";
import { z } from "zod";
import { create } from "zustand";

import { API_URL, api } from "@/api";
import { ENGLISH, LANGUAGES, isLanguage } from "@/languages";
import type { Language } from "@/languages";
import { FriendlyError } from "@/me";
import { RETIRED } from "@/mock/books";
import { ROME } from "@/mock/rome";
import { useSession } from "@/session";

const storage = createMMKV({ id: "reading" });
const progressSchema = z.record(z.string(), z.number());

const dayOf = (date: Date) => format(date, "yyyy-MM-dd");

const readLanguage = (): Language => {
  const saved = storage.getString("language");
  return isLanguage(saved) ? saved : ENGLISH;
};

/** Translating, recording and writing questions can take longer than other requests. */
const SLOW: RequestInit & { timeout: number } = { timeout: 120_000 };

type ReadingProgress = {
  /** How far each chapter was scrolled, from 0 to 1. Kept on this phone. */
  progress: z.infer<typeof progressSchema>;
  save: (id: string, progress: number) => void;
  /** What books are read, heard and quizzed in. */
  language: Language;
  setLanguage: (language: Language) => void;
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
  language: readLanguage(),
  setLanguage: (language) => {
    storage.set("language", language);
    set({ language });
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
    set({ progress: {}, language: ENGLISH, romeReadOn: undefined });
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

export const useChapter = (id: string, language: Language) =>
  useQuery({
    queryKey: ["chapter", id, language],
    queryFn: async () => {
      if (id === ROME.id) {
        return ROME;
      }
      const response = await api.chapters[":id"].$get({ param: { id }, query: { language } }, { init: SLOW });
      if (response.status === 429) {
        throw new FriendlyError("That's all the new translations for today. You can still read in English.");
      }
      if (response.status === 503) {
        throw new FriendlyError(
          `The ${LANGUAGES[language].english} version isn't ready. Try again in a moment.`,
        );
      }
      if (response.status !== 200) {
        throw new Error("/chapters/:id failed");
      }
      return response.json();
    },
    // The server already tried and said why it could not, so only the user asks again.
    retry: (failures, error) => !(error instanceof FriendlyError) && failures < 3,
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

export const useQuiz = (id: string, language: Language) =>
  useQuery({
    queryKey: ["quiz", id, language],
    queryFn: async () => {
      const response = await api.chapters[":id"].quiz.$get(
        { param: { id }, query: { language } },
        { init: SLOW },
      );
      if (response.status === 429) {
        throw new FriendlyError("That's all the new quizzes for today. Come back tomorrow for this one.");
      }
      if (response.status !== 200) {
        throw new FriendlyError("The quiz isn't ready. Try again in a moment.");
      }
      return response.json();
    },
    staleTime: Infinity,
    retry: false,
  });

export const useAnswerQuiz = (id: string, language: Language) => {
  const refresh = useRefreshCoins();
  return useMutation({
    mutationFn: async (answers: Array<number>) => {
      const response = await api.chapters[":id"].quiz.$post({
        param: { id },
        query: { language },
        json: { answers },
      });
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

/** Makes the server record this part if nobody has listened to it yet, without downloading it. */
export const prepareAudio = async (id: string, language: Language, part: number) => {
  const response = await api.chapters[":id"].audio[":part"].$get(
    { param: { id, part: String(part) }, query: { language } },
    { init: { ...SLOW, method: "HEAD" } },
  );
  if (response.status === 429) {
    throw new FriendlyError("That's all the new audio for today. You can still read the chapter.");
  }
  if (response.status !== 200) {
    throw new FriendlyError("The audio isn't ready. Tap play to try again.");
  }
};

export const audioSource = (id: string, language: Language, part: number) => ({
  uri: `${API_URL}/chapters/${id}/audio/${part}?language=${language}`,
  headers: { Authorization: `Bearer ${useSession.getState().token ?? ""}` },
});
