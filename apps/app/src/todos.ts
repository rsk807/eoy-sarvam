import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { File } from "expo-file-system";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { TFunction } from "i18next";

import { api } from "@/api";
import { shortDate } from "@/i18n/format";
import type { Language } from "@/languages";
import { FriendlyError } from "@/me";
import { useLanguage, useSettings } from "@/settings";

/** The server may ask a second AI model when the first one fails. */
const SLOW: { init: RequestInit & { timeout: number } } = { init: { timeout: 30_000 } };

/** Sarvam reads the pages first, and then a model finds the to-dos. */
const SLOWEST: typeof SLOW = { init: { timeout: 110_000 } };
/** The largest file that the server takes. */
const DOCUMENT_MB = 10;
/** Enough to read small print, and quick to send. */
const LONGEST_SIDE = 2000;

const fetchTodos = async () => {
  const response = await api.todos.$get();
  if (response.status !== 200) {
    throw new Error(`/todos: ${response.status}`);
  }
  const list = await response.json();
  useSettings.getState().keepTodos(list.todos.filter(({ doneOn }) => doneOn === null).map(({ id }) => id));
  return list;
};
export type Todos = Awaited<ReturnType<typeof fetchTodos>>;
export type Todo = Todos["todos"][number];

export const useTodos = () => useQuery({ queryKey: ["todos"], queryFn: fetchTodos, gcTime: Infinity });

/** Due today, Due tomorrow, Due Sun, 27 Dec, or was due Thu, 24 Dec. */
export const dueText = (due: string, today: string, t: TFunction, language: Language) => {
  const days = Math.round((parseISO(due).getTime() - parseISO(today).getTime()) / (24 * 60 * 60_000));
  if (days === 0) {
    return t("todos.dueToday");
  }
  if (days === 1) {
    return t("todos.dueTomorrow");
  }
  return t(days < 0 ? "todos.wasDue" : "todos.dueOn", { date: shortDate(due, language) });
};

export const pickDue = (due: string, { today, lastDue }: Todos, onPick: (due: string) => void) =>
  DateTimePickerAndroid.open({
    mode: "date",
    value: parseISO(due),
    minimumDate: parseISO(today),
    maximumDate: parseISO(lastDue),
    onValueChange: (_event, date) => onPick(format(date, "yyyy-MM-dd")),
  });

type Words = {
  words: string;
  draftId: string | undefined;
  /** When the reminder comes so far, as HH:MM. */
  time: string;
};

const writeTodo = async ({ words, draftId, time, language }: Words & { language: Language }) => {
  const response = draftId
    ? await api.todos[":id"].change.$post({ param: { id: draftId }, json: { words, language, time } }, SLOW)
    : await api.todos.drafts.$post({ json: { words, language } }, SLOW);
  if (response.status === 200) {
    return response.json();
  }
  if (response.status === 422) {
    const problem = await response.json();
    throw new FriendlyError((t) => ("reason" in problem ? problem.reason : t("errors.aiDown")));
  }
  if (response.status === 429) {
    throw new FriendlyError((t) => t("errors.todoLimit"));
  }
  if (response.status === 503) {
    throw new FriendlyError((t) => t("errors.aiDown"));
  }
  if (response.status === 404) {
    throw new FriendlyError((t) => t("errors.todoGone"));
  }
  throw new Error(`/todos: ${response.status}`);
};
export type Draft = Awaited<ReturnType<typeof writeTodo>>;

/** Writes a new draft, or changes the one with this id. */
export const useWriteTodo = () => {
  const language = useLanguage();
  return useMutation({ mutationFn: (words: Words) => writeTodo({ ...words, language }) });
};

/** The bytes of a photo, made small, whatever kind of picture it was. */
const readPhoto = async (uri: string) => {
  const photo = await ImageManipulator.manipulate(uri).renderAsync();
  const side = photo.width > photo.height ? { width: LONGEST_SIDE } : { height: LONGEST_SIDE };
  const small =
    Math.max(photo.width, photo.height) > LONGEST_SIDE
      ? await ImageManipulator.manipulate(photo).resize(side).renderAsync()
      : photo;
  const saved = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  const file = new File(saved.uri);
  try {
    return await file.bytes();
  } finally {
    file.delete();
  }
};

const readFile = async (file: File) => {
  if (file.type !== "application/pdf" && file.extension.toLowerCase() !== ".pdf") {
    return readPhoto(file.uri).catch(() => {
      throw new FriendlyError((t) => t("errors.documentType"));
    });
  }
  if (file.size > DOCUMENT_MB * 1024 * 1024) {
    throw new FriendlyError((t) => t("errors.documentTooBig", { size: DOCUMENT_MB }));
  }
  return file.bytes();
};

const readDocument = async (picked: File, language: Language) => {
  const body = await readFile(picked);
  const response = await api.todos.document.$post(
    { query: { language } },
    { init: { ...SLOWEST.init, body } },
  );
  if (response.status === 200) {
    return response.json();
  }
  if (response.status === 422) {
    const problem = await response.json();
    throw new FriendlyError((t) => {
      if ("reason" in problem) {
        return problem.reason;
      }
      return t(problem.error === "locked" ? "errors.documentLocked" : "errors.documentUnreadable");
    });
  }
  if (response.status === 429) {
    throw new FriendlyError((t) => t("errors.documentLimit"));
  }
  if (response.status === 503) {
    throw new FriendlyError((t) => t("errors.aiDown"));
  }
  throw new Error(`/todos/document: ${response.status}`);
};
export type Found = Awaited<ReturnType<typeof readDocument>>;

/** Turns a PDF or a photo into drafts. */
export const useReadDocument = () => {
  const language = useLanguage();
  return useMutation({ mutationFn: (picked: File) => readDocument(picked, language) });
};

/** Nothing waits for the new list, so an answer shows right away even when the connection is bad. */
const useRefreshTodos = () => {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: ["todos"] });
  };
};

/** Saves all of them or none. */
export const useSaveTodos = () => {
  const refresh = useRefreshTodos();
  return useMutation({
    mutationFn: async (picked: Array<{ id: string; due: string }>) => {
      const response = await api.todos.save.$post({ json: { todos: picked } });
      if (response.status === 422) {
        throw new FriendlyError((t) => t("errors.dayPassed"));
      }
      if (response.status === 404) {
        throw new FriendlyError((t) => t("errors.todoGone"));
      }
      if (!response.ok) {
        throw new Error(`/todos/save: ${response.status}`);
      }
    },
    retry: (count, error) => count < 2 && !(error instanceof FriendlyError),
    onSuccess: () => notificationAsync(NotificationFeedbackType.Success),
    onSettled: refresh,
  });
};

export const useDeleteTodo = () => {
  const refresh = useRefreshTodos();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.todos[":id"].$delete({ param: { id } });
      // Gone already is what they wanted.
      if (!response.ok && response.status !== 404) {
        throw new Error(`/todos/delete: ${response.status}`);
      }
    },
    onSettled: refresh,
  });
};

/** What AI can help with. */
export type StuckReason = "too_big" | "confusing";

/** One small step into a to-do. It asks only once there is a reason, and the answer stays the same. */
export const useHint = (id: string, reason: StuckReason | undefined) => {
  const language = useLanguage();
  const refresh = useRefreshTodos();
  return useQuery({
    queryKey: ["unstick", id, reason, language],
    enabled: reason !== undefined,
    // Whoever is stuck can start without it, so nothing asks again behind their back.
    staleTime: Infinity,
    retry: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (!reason) {
        throw new Error("There is nothing to help with");
      }
      const response = await api.todos[":id"].unstick.$post(
        { param: { id }, json: { reason, language } },
        SLOW,
      );
      if (response.status === 200) {
        return response.json();
      }
      if (response.status === 429) {
        throw new FriendlyError((t) => t("errors.todoLimit"));
      }
      if (response.status === 503) {
        throw new FriendlyError((t) => t("errors.aiDown"));
      }
      if (response.status === 404 || response.status === 409) {
        // Deleted or finished somewhere else.
        refresh();
        throw new FriendlyError((t) => t("errors.todoGone"));
      }
      throw new Error(`/todos/unstick: ${response.status}`);
    },
  });
};

/** From then on the photo only has to show the small step. */
export const useShrinkTodo = (id: string) => {
  const client = useQueryClient();
  const refresh = useRefreshTodos();
  const language = useLanguage();
  return useMutation({
    mutationFn: async () => {
      const response = await api.todos[":id"].shrink.$post({ param: { id }, json: { language } });
      if (response.status === 200) {
        return response.json();
      }
      if (response.status === 404) {
        throw new FriendlyError((t) => t("errors.todoGone"));
      }
      throw new Error(`/todos/shrink: ${response.status}`);
    },
    onSuccess: ({ proof }) => {
      client.setQueryData<Todos>(
        ["todos"],
        (list) =>
          list && { ...list, todos: list.todos.map((todo) => (todo.id === id ? { ...todo, proof } : todo)) },
      );
    },
    onSettled: refresh,
  });
};

export const useCheckPhoto = (id: string) => {
  const client = useQueryClient();
  const language = useLanguage();
  return useMutation({
    mutationFn: async (uri: string) => {
      const body = await new File(uri).bytes();
      const response = await api.todos[":id"].photo.$post(
        { param: { id }, query: { language } },
        { init: { ...SLOW.init, body } },
      );
      if (response.status === 200) {
        return response.json();
      }
      if (response.status === 429) {
        throw new FriendlyError((t) => t("errors.photoLimit"));
      }
      if (response.status === 503) {
        throw new FriendlyError((t) => t("errors.aiDown"));
      }
      if (response.status === 404) {
        throw new FriendlyError((t) => t("errors.todoGone"));
      }
      throw new Error(`/todos/photo: ${response.status}`);
    },
    onSuccess: ({ done }) =>
      notificationAsync(done ? NotificationFeedbackType.Success : NotificationFeedbackType.Warning),
    onSettled: () => {
      for (const key of ["todos", "me", "ranks"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
    },
  });
};
