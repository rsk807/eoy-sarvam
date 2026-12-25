import { randomUUID } from "expo-crypto";
import { createMMKV } from "react-native-mmkv";
import { z } from "zod";
import { create } from "zustand";

import { CURRENCIES } from "@/me";
import { cancelReminders, nextDue, nextReminder, planReminders } from "@/reminders";
import { REWARDED_TODOS_A_DAY } from "@/rewards";

export const LEAD_MINUTES = [0, 10, 30, 60] as const;
export const REPEATS = ["once", "daily", "weekdays", "weekly"] as const;

const alertSchema = z.object({
  leadMinutes: z.union([z.literal(0), z.literal(10), z.literal(30), z.literal(60)]),
  repeat: z.enum(REPEATS),
  mode: z.enum(["standard", "alarm"]),
  /** Whether the alert offers the block screen. The apps are blocked either way. */
  shield: z.boolean(),
});
export type Alert = z.infer<typeof alertSchema>;

const todoSchema = z.object({
  id: z.string(),
  title: z.string(),
  currency: z.enum(CURRENCIES),
  points: z.number(),
  rationale: z.string(),
  dueAt: z.string().nullable(),
  alert: alertSchema,
  reminderIds: z.array(z.string()),
  /** Moves only the next reminder, not the time it is due. */
  snoozedUntil: z.string().nullable().default(null),
  doneAt: z.string().nullable(),
});
export type Todo = z.infer<typeof todoSchema>;
export type TodoDraft = Pick<Todo, "title" | "currency" | "points" | "rationale" | "dueAt" | "alert">;

export const SNOOZE_MINUTES = 15;

export const DEFAULT_ALERT: Alert = { leadMinutes: 0, repeat: "once", mode: "standard", shield: false };

const storage = createMMKV({ id: "todos" });
const LIST = "list";

const readTodos = () => {
  const saved = storage.getString(LIST);
  return saved === undefined ? [] : z.array(todoSchema).parse(JSON.parse(saved));
};

type Todos = {
  /** To-dos stay on this phone. */
  todos: Array<Todo>;
  add: (draft: TodoDraft) => Promise<Todo>;
  /** Also plans the reminders again. */
  update: (id: string, change: Partial<TodoDraft>) => Promise<void>;
  /** A to-do that repeats comes back for its next day. */
  complete: (id: string) => Promise<void>;
  snooze: (id: string) => Promise<void>;
  /** Plans every open reminder again, after an alert setting changed. */
  replan: () => Promise<void>;
  remove: (id: string) => Promise<void>;
  reset: () => Promise<void>;
};

export const useTodos = create<Todos>((set, get) => {
  const save = (todos: Array<Todo>) => {
    storage.set(LIST, JSON.stringify(todos));
    set({ todos });
  };
  const replace = (next: Todo) => save(get().todos.map((todo) => (todo.id === next.id ? next : todo)));
  const find = (id: string) => get().todos.find((todo) => todo.id === id);
  /** Saves a to-do and swaps its old reminders for new ones. */
  const plan = async (todo: Todo) => {
    await cancelReminders(todo.reminderIds);
    const next = { ...todo, reminderIds: [] };
    replace(next);
    replace({ ...next, reminderIds: await planReminders(next) });
  };

  return {
    todos: readTodos(),
    add: async (draft) => {
      const todo = { ...draft, id: randomUUID(), reminderIds: [], snoozedUntil: null, doneAt: null };
      // Saved first, so a to-do is never lost when the phone refuses the reminder.
      save([...get().todos, todo]);
      const planned = { ...todo, reminderIds: await planReminders(todo) };
      replace(planned);
      return planned;
    },
    update: async (id, change) => {
      const todo = find(id);
      if (todo) {
        await plan({ ...todo, ...change, snoozedUntil: null });
      }
    },
    snooze: async (id) => {
      const todo = find(id);
      if (!todo) {
        return;
      }
      const now = new Date();
      const planned = todo.alert.repeat === "once" ? nextReminder(todo, now) : null;
      const from = Math.max(now.getTime(), planned?.getTime() ?? 0);
      await plan({ ...todo, snoozedUntil: new Date(from + SNOOZE_MINUTES * 60_000).toISOString() });
    },
    replan: async () => {
      await Promise.all(
        get()
          .todos.filter(({ doneAt, dueAt }) => doneAt === null && dueAt !== null)
          .map(plan),
      );
    },
    complete: async (id) => {
      const todo = find(id);
      if (!todo || todo.doneAt !== null) {
        return;
      }
      const now = new Date();
      replace({ ...todo, reminderIds: [], snoozedUntil: null, doneAt: now.toISOString() });
      await cancelReminders(todo.reminderIds);
      const due = nextDue(
        todo,
        todo.dueAt !== null && new Date(todo.dueAt) > now ? new Date(todo.dueAt) : now,
      );
      if (due) {
        const { title, currency, points, rationale, alert } = todo;
        await get().add({ title, currency, points, rationale, alert, dueAt: due.toISOString() });
      }
    },
    remove: async (id) => {
      const todo = find(id);
      save(get().todos.filter((item) => item.id !== id));
      await cancelReminders(todo?.reminderIds ?? []);
    },
    reset: async () => {
      const ids = get().todos.flatMap(({ reminderIds }) => reminderIds);
      save([]);
      await cancelReminders(ids);
    },
  };
});

const sameDay = (iso: string, day: Date) => new Date(iso).toDateString() === day.toDateString();

/** Due today, late, or without a date. */
export const isForToday = ({ dueAt, doneAt }: Todo) => {
  const endOfDay = new Date().setHours(23, 59, 59, 999);
  return doneAt === null && (dueAt === null || new Date(dueAt).getTime() <= endOfDay);
};
export const isUpcoming = (todo: Todo) => todo.doneAt === null && !isForToday(todo);

/** Soonest first. To-dos without a date come last. */
export const byDueDate = (a: Todo, b: Todo) => (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999");

export const rewardedToday = (todos: ReadonlyArray<Todo>) =>
  todos.filter(({ doneAt, points }) => doneAt !== null && points > 0 && sameDay(doneAt, new Date())).length;

export const canStillEarn = (todos: ReadonlyArray<Todo>) => rewardedToday(todos) < REWARDED_TODOS_A_DAY;

type DraftStore = {
  draft: TodoDraft | undefined;
  set: (draft: TodoDraft | undefined) => void;
};
/** The to-do being written. It lives here because the sheet and the date picker are two screens. */
export const useTodoDraft = create<DraftStore>((set) => ({
  draft: undefined,
  set: (draft) => set({ draft }),
}));
