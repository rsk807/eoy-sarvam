import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { File } from "expo-file-system";
import { NotificationFeedbackType, notificationAsync } from "expo-haptics";

import { api } from "@/api";
import { FriendlyError } from "@/me";

/** The server may ask a second AI model when the first one fails. */
const SLOW: { init: RequestInit & { timeout: number } } = { init: { timeout: 30_000 } };

const WRITE_LIMIT = "You've used today's AI help for to-dos. It resets at midnight.";
const PHOTO_LIMIT = "You've used today's photo checks. They reset at midnight.";
const AI_DOWN = "The AI isn't answering right now. Try again in a moment.";
const GONE = "This to-do no longer exists.";

const fetchTodos = async () => {
  const response = await api.todos.$get();
  if (response.status !== 200) {
    throw new Error(`/todos: ${response.status}`);
  }
  return response.json();
};
export type Todos = Awaited<ReturnType<typeof fetchTodos>>;
export type Todo = Todos["todos"][number];

export const useTodos = () => useQuery({ queryKey: ["todos"], queryFn: fetchTodos, gcTime: Infinity });

/** Due today, Due tomorrow, Due Sun 27 Dec, or was due Thu 24 Dec. */
export const dueText = (due: string, today: string) => {
  const days = Math.round((parseISO(due).getTime() - parseISO(today).getTime()) / (24 * 60 * 60_000));
  if (days === 0) {
    return "Due today";
  }
  if (days === 1) {
    return "Due tomorrow";
  }
  return `${days < 0 ? "was due" : "Due"} ${format(parseISO(due), "EEE d MMM")}`;
};

const writeTodo = async ({ words, draftId }: { words: string; draftId: string | undefined }) => {
  const response = draftId
    ? await api.todos[":id"].change.$post({ param: { id: draftId }, json: { words } }, SLOW)
    : await api.todos.drafts.$post({ json: { words } }, SLOW);
  if (response.status === 200) {
    return response.json();
  }
  if (response.status === 422) {
    const problem = await response.json();
    throw new FriendlyError("reason" in problem ? problem.reason : AI_DOWN);
  }
  if (response.status === 429) {
    throw new FriendlyError(WRITE_LIMIT);
  }
  if (response.status === 503) {
    throw new FriendlyError(AI_DOWN);
  }
  if (response.status === 404) {
    throw new FriendlyError(GONE);
  }
  throw new Error(`/todos: ${response.status}`);
};
export type Draft = Awaited<ReturnType<typeof writeTodo>>;

/** Writes a new draft, or changes the one with this id. */
export const useWriteTodo = () => useMutation({ mutationFn: writeTodo });

/** Nothing waits for the new list, so an answer shows right away even when the connection is bad. */
const useRefreshTodos = () => {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: ["todos"] });
  };
};

export const useSaveTodo = () => {
  const refresh = useRefreshTodos();
  return useMutation({
    mutationFn: async ({ id, due }: { id: string; due: string }) => {
      const response = await api.todos[":id"].save.$post({ param: { id }, json: { due } });
      if (response.status === 422) {
        throw new FriendlyError("That day has passed. Pick another due date.");
      }
      if (response.status === 404) {
        throw new FriendlyError(GONE);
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

export const useCheckPhoto = (id: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (uri: string) => {
      const body = await new File(uri).bytes();
      const response = await api.todos[":id"].photo.$post(
        { param: { id } },
        { init: { ...SLOW.init, body } },
      );
      if (response.status === 200) {
        return response.json();
      }
      if (response.status === 429) {
        throw new FriendlyError(PHOTO_LIMIT);
      }
      if (response.status === 503) {
        throw new FriendlyError(AI_DOWN);
      }
      if (response.status === 404) {
        throw new FriendlyError(GONE);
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
