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

/** Counts from `since` or from the last glass, whichever is later. */
export type WaterTimer = { on: boolean; minutes: number; since: number };
export const NO_TIMER: WaterTimer = { on: false, minutes: 30, since: 0 };
export const TIMER_LIMITS = { min: 15, max: 240 };

export type Reminder = { id: string; at: number } & (
  | { kind: "streak"; streak: number }
  | { kind: "water"; glasses: number; left: number; timed: boolean }
  | {
      kind: "todos";
      todos: Array<Pick<Todo, "id" | "title">>;
      /** They asked for it when they could not start. */
      again?: true;
    }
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

/** The next time that the clock shows this time of day. */
export const nextTime = (now: number, minutes: number) =>
  timeOn(now, minutes > minutesOf(new Date(now)) ? 0 : 1, minutes);

const fixedWaterTimes = (now: number, lastGlassAt: number) =>
  Array.from({ length: WATER_DAYS }, (_day, day) =>
    WATER_AT.map((minutes) => {
      const at = timeOn(now, day, minutes);
      return { at, id: `water-${dayInIndia(at)}-${minutes}` };
    }),
  )
    .flat()
    .filter(({ at }) => at - lastGlassAt >= JUST_DRANK_MS);

/** For the next 24 hours. Counting from a saved moment keeps the times the same however often this runs. */
const timedWaterTimes = (now: number, lastGlassAt: number, { minutes, since }: WaterTimer) => {
  const start = Math.max(since, lastGlassAt);
  const step = minutes * MINUTE_MS;
  const first = Math.max(1, Math.ceil((now - LATE_MS - start) / step));
  const last = Math.floor((now + DAY * MINUTE_MS - start) / step);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_time, index) => {
    const at = start + (first + index) * step;
    return { at, id: `water-timer-${at}` };
  }).filter(
    // The next day starts in the morning, also for someone without quiet hours.
    ({ at }) => dayInIndia(at) === dayInIndia(now) || minutesOf(new Date(at)) >= NIGHT.to,
  );
};

/** That time on the day a to-do is due, which is written as YYYY-MM-DD. */
export const todoTime = (due: string, minutes: number) => {
  const [year = 0, month = 1, day = 1] = due.split("-").map(Number);
  return new Date(year, month - 1, day, 0, minutes).getTime();
};

/** When to remind of a new to-do. Later in the evening when it is due today and the usual time has passed. */
export const newTodoTime = (due: string, now: number, quiet: QuietHours) => {
  const later = Math.ceil((minutesOf(new Date(now)) + HOUR) / 30) * 30;
  const fits = later < DAY && !isQuiet(later, quiet) && todoTime(due, later) > now;
  return todoTime(due, TODOS_AT) <= now && fits ? later : TODOS_AT;
};

/** From HH:MM, as the API writes a time of day. */
export const minutesFrom = (time: string) => {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * HOUR + minutes;
};

/** As HH:MM, for the API. */
export const clockOf = (minutes: number) =>
  [Math.floor(minutes / HOUR), minutes % HOUR].map((part) => String(part).padStart(2, "0")).join(":");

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
  timer: WaterTimer;
  todoTimes: TodoTimes;
  /** One more reminder for a to-do, by its id and in milliseconds. */
  todoNudges: Record<string, number>;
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
  todoNudges,
  timer,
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
    const times = timer.on ? timedWaterTimes(now, lastGlassAt, timer) : fixedWaterTimes(now, lastGlassAt);
    for (const { at, id } of times) {
      const glasses = dayInIndia(at) === known.today ? known.water.glasses : 0;
      if (soon(at) && !isQuiet(minutesOf(new Date(at)), quiet) && glasses < enough) {
        reminders.push({ id, kind: "water", at, glasses, left: goal - glasses, timed: timer.on });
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
      const again = todoNudges[id];
      if (!doneOn && again !== undefined && soon(again) && !isQuiet(minutesOf(new Date(again)), quiet)) {
        reminders.push({
          id: `todo-again-${id}`,
          kind: "todos",
          at: again,
          todos: [{ id, title }],
          again: true,
        });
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
