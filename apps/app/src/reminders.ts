import type { Me } from "@/me";
import { dayInIndia } from "@/time";
import type { Todo } from "@/todos";

/** All times of day here are minutes after midnight, on the phone's clock. */
const HOUR = 60;
const DAY = 24 * HOUR;
const MINUTE_MS = 60_000;

const STREAK_AT = 21 * HOUR;
const WATER_AT = [10, 12, 14, 16, 18, 20].map((hour) => hour * HOUR);
/** For a to-do without a time of its own. */
export const TODOS_AT = 17 * HOUR;
/** Someone who stops opening the app soon stops getting reminders. */
const WATER_DAYS = 2;
const TODO_DAYS = 7;
/** Without the exact alarm permission, Android may show a reminder this much later. */
const LATE = HOUR;
const LATE_MS = LATE * MINUTE_MS;
/** A glass this shortly before a water reminder makes it pointless. */
const JUST_DRANK_MS = HOUR * MINUTE_MS;

export const REMINDER_KINDS = ["streak", "water", "todos"] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];
export type ReminderSwitches = Record<ReminderKind, boolean>;
export const ALL_ON: ReminderSwitches = { streak: true, water: true, todos: true };

export type QuietHours = { on: boolean; from: number; to: number };
export const NIGHT: QuietHours = { on: true, from: 23 * HOUR, to: 7 * HOUR };

export type Reminder = { id: string; at: number } & (
  | { kind: "streak"; streak: number }
  | { kind: "water"; glasses: number }
  | { kind: "todos"; todos: Array<Pick<Todo, "id" | "title">> }
);

const wrap = (minutes: number) => ((minutes % DAY) + DAY) % DAY;

/** For something that comes right away. */
export const isQuietNow = (minutes: number, { on, from, to }: QuietHours) =>
  on && wrap(minutes - from) < wrap(to - from);

/** Also true in the hour before quiet hours, because a reminder from then can arrive in them. */
export const isQuiet = (minutes: number, { on, from, to }: QuietHours) => {
  if (!on) {
    return false;
  }
  const length = wrap(to - from) + LATE;
  const since = wrap(minutes - from + LATE);
  return (since > 0 && since < length) || since + DAY < length;
};

export const minutesOf = (time: Date) => time.getHours() * HOUR + time.getMinutes();

/** 9 pm, or one hour before quiet hours that are in the way. Undefined when those leave no room. */
export const streakTime = (quiet: QuietHours) =>
  [STREAK_AT, wrap(quiet.from - LATE)].find((minutes) => !isQuiet(minutes, quiet));

/** That time of day, some days from now. */
const timeOn = (now: number, days: number, minutes: number) => {
  const today = new Date(now);
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + days, 0, minutes).getTime();
};

/** That time on the day a to-do is due, which is written as YYYY-MM-DD. */
export const todoTime = (due: string, minutes: number) => {
  const [year = 0, month = 1, day = 1] = due.split("-").map(Number);
  return new Date(year, month - 1, day, 0, minutes).getTime();
};

/** The time of day they picked for a to-do, by its id. */
export type TodoTimes = Record<string, number>;

type Known = {
  now: number;
  /** Undefined until it is loaded. */
  me: Pick<Me, "today" | "activeDays" | "streak" | "water"> | undefined;
  todos: ReadonlyArray<Pick<Todo, "id" | "title" | "due" | "doneOn">> | undefined;
  /** How many glasses they want to drink in a day. */
  goal: number;
  lastGlassAt: number | undefined;
  switches: ReminderSwitches;
  todoTimes: TodoTimes;
  quiet: QuietHours;
};

/**
 * Every reminder that should come, as far as we know now. Our code does not run when one is shown, so this runs again
 * whenever something changes. One that is up to an hour old stays in, because Android may still be about to show it.
 */
export const planReminders = ({
  now,
  me,
  todos,
  goal,
  lastGlassAt = 0,
  switches,
  todoTimes,
  quiet,
}: Known) => {
  const soon = (at: number) => at > now - LATE_MS;
  // Yesterday's numbers say nothing about today.
  const known = me?.today === dayInIndia(now) ? me : undefined;
  const reminders: Array<Reminder> = [];

  const evening = streakTime(quiet);
  if (switches.streak && known && known.streak > 0 && evening !== undefined) {
    const at = timeOn(now, known.activeDays.includes(known.today) ? 1 : 0, evening);
    if (soon(at)) {
      reminders.push({ id: "streak", kind: "streak", at, streak: known.streak });
    }
  }

  if (switches.water && known) {
    const enough = Math.min(goal, known.water.cap);
    for (let day = 0; day < WATER_DAYS; day += 1) {
      for (const minutes of WATER_AT) {
        const at = timeOn(now, day, minutes);
        const glasses = dayInIndia(at) === known.today ? known.water.glasses : 0;
        if (soon(at) && !isQuiet(minutes, quiet) && glasses < enough && at - lastGlassAt >= JUST_DRANK_MS) {
          reminders.push({ id: `water-${dayInIndia(at)}-${minutes}`, kind: "water", at, glasses });
        }
      }
    }
  }

  if (switches.todos && todos) {
    const lastDefault = timeOn(now, TODO_DAYS, 0);
    const due = new Map<string, { at: number; todos: Array<Pick<Todo, "id" | "title">> }>();
    for (const { id, title, due: date, doneOn } of todos) {
      const minutes = todoTimes[id] ?? TODOS_AT;
      const at = todoTime(date, minutes);
      const planned = id in todoTimes || at < lastDefault;
      if (!doneOn && planned && soon(at) && !isQuiet(minutes, quiet)) {
        const key = `todos-${date}-${minutes}`;
        due.set(key, { at, todos: [...(due.get(key)?.todos ?? []), { id, title }] });
      }
    }
    reminders.push(...[...due].map(([id, together]) => ({ id, kind: "todos" as const, ...together })));
  }
  return {
    reminders,
    /** What could not be planned, so whatever was planned before still counts. */
    unknown: REMINDER_KINDS.filter((kind) => switches[kind] && (kind === "todos" ? !todos : !known)),
  };
};
export type ReminderPlan = ReturnType<typeof planReminders>;
