import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import { createMMKV } from "react-native-mmkv";
import { z } from "zod";
import { create } from "zustand";

import { API_URL, api } from "@/api";
import { LANGUAGES, isLanguage } from "@/languages";
import type { Language } from "@/languages";
import { FriendlyError } from "@/me";
import { useSession } from "@/session";
import { useLanguage } from "@/settings";

const storage = createMMKV({ id: "reading" });
const scrolledSchema = z.record(z.string(), z.number());

const readLanguage = (): Language | undefined => {
  const saved = storage.getString("language");
  return isLanguage(saved) ? saved : undefined;
};

type ReadingProgress = {
  /** How far each unfinished chapter was scrolled, from 0 to 1. Kept on this phone. */
  scrolled: z.infer<typeof scrolledSchema>;
  save: (chapterId: string, scrolled: number) => void;
  forget: (chapterId: string) => void;
  /** Chosen just for books. Undefined while they follow the language of the app. */
  language: Language | undefined;
  setLanguage: (language: Language) => void;
  reset: () => void;
};

export const useReadingProgress = create<ReadingProgress>((set, get) => {
  const keep = (scrolled: ReadingProgress["scrolled"]) => {
    storage.set("scrolled", JSON.stringify(scrolled));
    set({ scrolled });
  };
  return {
    scrolled: scrolledSchema.parse(JSON.parse(storage.getString("scrolled") ?? "{}")),
    save: (chapterId, scrolled) => keep({ ...get().scrolled, [chapterId]: scrolled }),
    forget: (chapterId) => {
      const { [chapterId]: _, ...others } = get().scrolled;
      keep(others);
    },
    language: readLanguage(),
    setLanguage: (language) => {
      storage.set("language", language);
      set({ language });
    },
    reset: () => {
      keep({});
      storage.remove("language");
      set({ language: undefined });
    },
  };
});

/** What books are read, heard and quizzed in. */
export const useReadingLanguage = () => {
  const app = useLanguage();
  return useReadingProgress((state) => state.language) ?? app;
};

/** Making something new can take longer than other requests. */
const SLOW: { init: RequestInit & { timeout: number } } = { init: { timeout: 120_000 } };

/** The genres, the books in progress and how many chapters were read today. */
export const useShelf = () =>
  useQuery({
    queryKey: ["shelf"],
    queryFn: async () => {
      const response = await api.shelf.$get();
      if (!response.ok) {
        throw new Error("/shelf failed");
      }
      return response.json();
    },
  });

/** Takes a book out of Keep reading. Opening it again puts it back. */
export const useLeaveBook = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (bookId: number) => {
      const response = await api.shelf[":id"].$delete({ param: { id: String(bookId) } });
      if (response.status !== 200) {
        throw new Error("/shelf/:id failed");
      }
    },
    onSettled: () =>
      Promise.all(["shelf", "book"].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
};

type Shelf = NonNullable<ReturnType<typeof useShelf>["data"]>;
export type Genre = Shelf["genres"][number];
export type BookInProgress = Shelf["reading"][number];

/** Popular books, or whatever matches the genre and the search. */
export const useBooks = (genre: Genre | undefined, search: string) =>
  useInfiniteQuery({
    queryKey: ["books", genre, search],
    queryFn: async ({ pageParam }) => {
      const query = { page: String(pageParam), ...(genre && { genre }), ...(search && { query: search }) };
      const response = await api.books.$get({ query });
      if (response.status !== 200) {
        throw new Error("/books failed");
      }
      return response.json();
    },
    initialPageParam: 0,
    getNextPageParam: ({ nextPage }) => nextPage,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
export type BookCard = NonNullable<ReturnType<typeof useBooks>["data"]>["pages"][number]["books"][number];

export const useBook = (id: string) =>
  useQuery({
    queryKey: ["book", id],
    queryFn: async () => {
      const response = await api.books[":id"].$get({ param: { id } }, SLOW);
      if (response.status === 429) {
        throw new FriendlyError((t) => t("errors.bookLimit"));
      }
      if (response.status === 503 || response.status === 404) {
        throw new FriendlyError((t) => t("errors.bookUnavailable"));
      }
      if (response.status !== 200) {
        throw new Error("/books/:id failed");
      }
      return response.json();
    },
    retry: false,
  });

export const useChapter = (id: string, language: Language) =>
  useQuery({
    queryKey: ["chapter", id, language],
    queryFn: async ({ client }) => {
      const response = await api.chapters[":id"].$get({ param: { id }, query: { language } }, SLOW);
      if (response.status === 429) {
        throw new FriendlyError((t) => t("errors.translationLimit"));
      }
      if (response.status === 503) {
        throw new FriendlyError((t) => t("errors.translationFailed", { language: LANGUAGES[language].name }));
      }
      if (response.status !== 200) {
        throw new Error("/chapters/:id failed");
      }
      // Opening it moved the bookmark.
      void client.invalidateQueries({ queryKey: ["shelf"] });
      void client.invalidateQueries({ queryKey: ["book"] });
      return response.json();
    },
    // The server already tried and said why it could not, so only the user asks again.
    retry: (failures, error) => !(error instanceof FriendlyError) && failures < 3,
    staleTime: Infinity,
    // Opening a chapter starts its clock on the server, so always ask again.
    gcTime: 0,
  });

const useRefreshReading = () => {
  const client = useQueryClient();
  return () =>
    Promise.all(["me", "shelf", "book", "ranks"].map((key) => client.invalidateQueries({ queryKey: [key] })));
};

/** They reached the end before anyone could have read it. */
export class TooSoonError extends FriendlyError {
  constructor(readonly secondsLeft: number) {
    super((t) => t("errors.tooFast", { count: secondsLeft }));
  }
}

export const useFinishChapter = (id: string) => {
  const refresh = useRefreshReading();
  return useMutation({
    mutationFn: async () => {
      const response = await api.chapters[":id"].finish.$post({ param: { id } });
      if (response.status === 409) {
        const { secondsLeft } = await response.json();
        throw new TooSoonError(secondsLeft);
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
      const response = await api.chapters[":id"].quiz.$get({ param: { id }, query: { language } }, SLOW);
      if (response.status === 429) {
        throw new FriendlyError((t) => t("errors.quizLimit"));
      }
      if (response.status !== 200) {
        throw new FriendlyError((t) => t("errors.quizFailed"));
      }
      return response.json();
    },
    staleTime: Infinity,
    retry: false,
  });

export const useAnswerQuiz = (id: string, language: Language) => {
  const refresh = useRefreshReading();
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

const signedIn = (path: string) => ({
  uri: `${API_URL}${path}`,
  headers: { Authorization: `Bearer ${useSession.getState().token ?? ""}` },
});
export const audioSource = (id: string, language: Language, part: number) =>
  signedIn(`/chapters/${id}/audio/${part}?language=${language}`);
export const coverSource = (bookId: number) => signedIn(`/books/${bookId}/cover`);

/** Makes the server record this part if nobody has listened to it yet, without downloading it. */
export const prepareAudio = async (id: string, language: Language, part: number) => {
  const response = await api.chapters[":id"].audio[":part"].$get(
    { param: { id, part: String(part) }, query: { language } },
    { init: { ...SLOW.init, method: "HEAD" } },
  );
  if (response.status === 429) {
    throw new FriendlyError((t) => t("errors.audioLimit"));
  }
  if (response.status !== 200) {
    throw new FriendlyError((t) => t("errors.audioFailed"));
  }
};
