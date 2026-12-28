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
import {
  MAX_CHAPTER_PROGRESS,
  mergeRecentEntries,
  putCapped,
  toggleBookmarkEntry,
  upsertRecent,
} from "@/reader-follow";
import type { RecentBookEntry, SavedBookmarkEntry } from "@/reader-follow";
import { useSession } from "@/session";
import { useLanguage } from "@/settings";

const storage = createMMKV({ id: "reading" });
const scrolledSchema = z.record(z.string(), z.number());
const bookmarksSchema = z.record(z.string(), z.number().int().min(0));
const recentBookSchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  author: z.string(),
  genre: z.string(),
  chapterId: z.string(),
  chapter: z.string(),
  chapters: z.number().int().positive().nullable(),
  chapterMinutes: z.number().int().positive(),
  done: z.number().int().min(0),
  minutes: z.number().int().positive().nullable(),
});
const recentsSchema = z.array(recentBookSchema);
const savedBookmarkSchema = z.object({
  bookId: z.number().int().positive(),
  title: z.string(),
  author: z.string(),
  genre: z.string(),
  chapterId: z.string().optional(),
  chapter: z.string().optional(),
  line: z.number().int().min(0).optional(),
});
const savedBooksSchema = z.array(savedBookmarkSchema);

const readStored = <Value>(key: string, schema: z.ZodType<Value>, fallback: Value): Value => {
  const raw = storage.getString(key);
  if (!raw) {
    return fallback;
  }
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
};

const readLanguage = (): Language | undefined => {
  const saved = storage.getString("language");
  return isLanguage(saved) ? saved : undefined;
};

type ReadingProgress = {
  /** How far each unfinished chapter was scrolled, from 0 to 1. Kept on this phone. */
  scrolled: z.infer<typeof scrolledSchema>;
  /** Last active reading line index per unfinished chapter, for exact resume. */
  bookmarks: z.infer<typeof bookmarksSchema>;
  /** Most recently opened books, capped so local storage stays tiny. */
  recents: Array<RecentBookEntry>;
  /** Books or exact chapter spots manually bookmarked by the user. */
  savedBooks: Array<SavedBookmarkEntry>;
  save: (chapterId: string, scrolled: number) => void;
  saveBookmark: (chapterId: string, line: number) => void;
  recordRecent: (book: RecentBookEntry) => void;
  removeRecent: (bookId: number) => void;
  toggleSavedBook: (entry: SavedBookmarkEntry) => boolean;
  removeSavedBook: (bookId: number) => void;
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
  const keepBookmarks = (bookmarks: ReadingProgress["bookmarks"]) => {
    storage.set("bookmarks", JSON.stringify(bookmarks));
    set({ bookmarks });
  };
  const keepRecents = (recents: Array<RecentBookEntry>) => {
    storage.set("recents", JSON.stringify(recents));
    set({ recents });
  };
  const keepSavedBooks = (savedBooks: Array<SavedBookmarkEntry>) => {
    storage.set("savedBooks", JSON.stringify(savedBooks));
    set({ savedBooks });
  };
  return {
    scrolled: readStored("scrolled", scrolledSchema, {}),
    bookmarks: readStored("bookmarks", bookmarksSchema, {}),
    recents: readStored("recents", recentsSchema, []),
    savedBooks: readStored("savedBooks", savedBooksSchema, []),
    save: (chapterId, scrolled) => keep(putCapped(get().scrolled, chapterId, scrolled, MAX_CHAPTER_PROGRESS)),
    saveBookmark: (chapterId, line) => {
      if (get().bookmarks[chapterId] !== line) {
        keepBookmarks(putCapped(get().bookmarks, chapterId, line, MAX_CHAPTER_PROGRESS));
      }
    },
    recordRecent: (book) => keepRecents(upsertRecent(get().recents, book)),
    removeRecent: (bookId) => keepRecents(get().recents.filter((item) => item.id !== bookId)),
    toggleSavedBook: (entry) => {
      const { next, saved } = toggleBookmarkEntry(get().savedBooks, entry);
      keepSavedBooks(next);
      if (saved && entry.chapterId !== undefined && entry.line !== undefined) {
        keepBookmarks(putCapped(get().bookmarks, entry.chapterId, entry.line, MAX_CHAPTER_PROGRESS));
      }
      return saved;
    },
    removeSavedBook: (bookId) => keepSavedBooks(get().savedBooks.filter((item) => item.bookId !== bookId)),
    forget: (chapterId) => {
      const { [chapterId]: _, ...others } = get().scrolled;
      keep(others);
      const { [chapterId]: _b, ...otherBookmarks } = get().bookmarks;
      keepBookmarks(otherBookmarks);
    },
    language: readLanguage(),
    setLanguage: (language) => {
      storage.set("language", language);
      set({ language });
    },
    reset: () => {
      keep({});
      keepBookmarks({});
      keepRecents([]);
      keepSavedBooks([]);
      storage.remove("language");
      set({ language: undefined });
    },
  };
});

export { mergeRecentEntries };
export type { RecentBookEntry, SavedBookmarkEntry };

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
      useReadingProgress.getState().removeRecent(bookId);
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

const fetchBook = async (id: string) => {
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
};

export const useBook = (id: string) =>
  useQuery({
    queryKey: ["book", id],
    queryFn: () => fetchBook(id),
    staleTime: 60_000,
    retry: false,
  });

/** Starts downloading a book as soon as the finger touches its cover. */
export const usePrefetchBook = () => {
  const client = useQueryClient();
  return (id: number) => {
    const key = String(id);
    void client.prefetchQuery({
      queryKey: ["book", key],
      queryFn: () => fetchBook(key),
      staleTime: 60_000,
    });
  };
};

/** Finds already-listed metadata for a book so its cover and title appear immediately while chapters load. */
export const useBookPreview = (id: string): BookCard | undefined => {
  const client = useQueryClient();
  const numeric = Number(id);
  const shelf = client.getQueryData<Shelf>(["shelf"]);
  const fromShelf = shelf?.reading.find((book) => book.id === numeric);
  if (fromShelf) {
    return fromShelf;
  }
  const lists = client.getQueriesData<{ pages: Array<{ books: Array<BookCard> }> }>({
    queryKey: ["books"],
  });
  for (const [, data] of lists) {
    for (const page of data?.pages ?? []) {
      const match = page.books.find((book) => book.id === numeric);
      if (match) {
        return match;
      }
    }
  }
  return undefined;
};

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
