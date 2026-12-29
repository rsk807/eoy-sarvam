import { expect, test } from "bun:test";

import {
  ALL_ON,
  NIGHT,
  NO_TIMER,
  clockOf,
  isQuiet,
  isQuietNow,
  minutesFrom,
  newTodoTime,
  nextTime,
  planReminders,
  streakTime,
} from "@/reminders";

const HOUR = 60;
const TODAY = "2026-12-26";
/** These tests, like the phones, are in India. */
process.env.TZ = "Asia/Kolkata";
const at = (time: string, day = TODAY) => Date.parse(`${day}T${time}:00+05:30`);

type Known = Parameters<typeof planReminders>[0];
const ME: NonNullable<Known["me"]> = {
  today: TODAY,
  activeDays: ["2026-12-25"],
  streak: 12,
  water: { glasses: 0, cap: 6 },
};
const DONE = { ...ME, activeDays: ["2026-12-25", TODAY], streak: 13 };
const todo = (id: string, due: string, doneOn: string | null = null) => ({ id, title: id, due, doneOn });

const plan = (known: Partial<Known> = {}) =>
  planReminders({
    now: at("08:00"),
    me: ME,
    todos: [],
    goal: 8,
    lastGlassAt: undefined,
    switches: ALL_ON,
    timer: NO_TIMER,
    todoTimes: {},
    todoNudges: {},
    quiet: NIGHT,
    ...known,
  });
const only = (kind: string, known?: Partial<Known>) =>
  plan(known).reminders.filter((reminder) => reminder.kind === kind);
const times = (kind: string, known?: Partial<Known>) =>
  only(kind, known).map((reminder) =>
    new Date(reminder.at + 5.5 * HOUR * 60_000).toISOString().slice(5, 16).replace("T", " "),
  );

test("the streak saver comes today, or tomorrow once today is done", () => {
  expect(times("streak")).toEqual(["12-26 21:00"]);
  expect(times("streak", { me: DONE })).toEqual(["12-27 21:00"]);
  expect(only("streak", { me: DONE })[0]).toMatchObject({ streak: 13 });
});

test("there is no streak saver without a streak, or once the evening has passed", () => {
  expect(times("streak", { me: { ...ME, activeDays: [], streak: 0 } })).toEqual([]);
  expect(times("streak", { now: at("22:30") })).toEqual([]);
});

test("a late reminder stays planned for an hour, until its task is done", () => {
  expect(times("streak", { now: at("21:40") })).toEqual(["12-26 21:00"]);
  expect(times("streak", { now: at("21:40"), me: DONE })).toEqual(["12-27 21:00"]);
});

test("water comes for the rest of today and all of tomorrow", () => {
  const tomorrow = ["10", "12", "14", "16", "18", "20"].map((hour) => `12-27 ${hour}:00`);
  expect(times("water", { now: at("15:30") })).toEqual([
    "12-26 16:00",
    "12-26 18:00",
    "12-26 20:00",
    ...tomorrow,
  ]);
  const me = { ...ME, water: { glasses: 3, cap: 6 } };
  const [today, ...others] = only("water", { now: at("19:30"), me });
  expect(today).toMatchObject({ glasses: 3 });
  expect(others.map((reminder) => ("glasses" in reminder ? reminder.glasses : undefined))).toEqual([
    0, 0, 0, 0, 0, 0,
  ]);
});

test.each([
  ["the goal", { glasses: 5, cap: 6 }, 5],
  ["the daily cap", { glasses: 6, cap: 6 }, 8],
])("no more water comes today after %s", (_name, water, goal) => {
  const days = times("water", { me: { ...ME, water }, goal }).map((time) => time.slice(0, 5));
  expect(new Set(days)).toEqual(new Set(["12-27"]));
});

test("a glass in the hour before a water reminder skips it", () => {
  const known = { now: at("11:30"), lastGlassAt: at("11:30") };
  expect(times("water", known)[0]).toBe("12-26 14:00");
  expect(times("water", { ...known, lastGlassAt: at("11:00") })[0]).toBe("12-26 12:00");
});

test("to-dos come on the day they are due, for a week, and as one reminder", () => {
  const todos = [
    todo("a", TODAY),
    todo("b", TODAY),
    todo("done", TODAY, TODAY),
    todo("late", "2026-12-25"),
    todo("c", "2027-01-01"),
    todo("far", "2027-01-02"),
  ];
  expect(times("todos", { todos })).toEqual(["12-26 17:00", "01-01 17:00"]);
  expect(only("todos", { todos })[0]).toMatchObject({
    todos: [
      { id: "a", title: "a" },
      { id: "b", title: "b" },
    ],
  });
});

test("a to-do comes at the time they picked, also when it is due later than a week from now", () => {
  const todos = [todo("a", TODAY), todo("b", TODAY), todo("c", TODAY), todo("far", "2027-01-20")];
  const todoTimes = { a: 9.5 * HOUR, b: 9.5 * HOUR, far: 18 * HOUR };
  expect(times("todos", { todos, todoTimes })).toEqual(["12-26 09:30", "12-26 17:00", "01-20 18:00"]);
  expect(only("todos", { todos, todoTimes })[0]).toMatchObject({ todos: [{ id: "a" }, { id: "b" }] });
});

test("a picked time that has passed, or is in quiet hours, brings no reminder", () => {
  const todos = [todo("a", TODAY)];
  expect(times("todos", { todos, now: at("12:00"), todoTimes: { a: 9 * HOUR } })).toEqual([]);
  expect(times("todos", { todos, todoTimes: { a: 23.5 * HOUR } })).toEqual([]);
});

test("nothing comes in quiet hours, or in the hour before them", () => {
  const quiet = { on: true, from: 19 * HOUR, to: 13 * HOUR };
  const todos = [todo("a", TODAY)];
  expect(times("water", { quiet })).toEqual([
    "12-26 14:00",
    "12-26 16:00",
    "12-26 18:00",
    "12-27 14:00",
    "12-27 16:00",
    "12-27 18:00",
  ]);
  expect(times("streak", { quiet })).toEqual(["12-26 18:00"]);
  expect(times("todos", { todos, quiet: { on: true, from: 17.5 * HOUR, to: 18 * HOUR } })).toEqual([]);
  expect(times("streak", { quiet: { ...quiet, on: false } })).toEqual(["12-26 21:00"]);
});

test("quiet hours cross midnight and start an hour early", () => {
  const quietAt = (hour: number) => isQuiet(hour * HOUR, NIGHT);
  expect([21.9, 22, 22.1, 23, 0, 3, 6.9, 7, 12].map(quietAt)).toEqual([
    false,
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    false,
  ]);
  expect(streakTime({ on: true, from: 21.5 * HOUR, to: 7 * HOUR })).toBe(20.5 * HOUR);
  expect(streakTime({ on: true, from: 21 * HOUR, to: 20.5 * HOUR })).toBeUndefined();
});

test("each switch turns off only its own reminders", () => {
  const todos = [todo("a", TODAY)];
  const kinds = (switches: Partial<typeof ALL_ON>) =>
    new Set(plan({ todos, switches: { ...ALL_ON, ...switches } }).reminders.map(({ kind }) => kind));
  expect(kinds({})).toEqual(new Set(["streak", "water", "todos"]));
  expect(kinds({ streak: false })).toEqual(new Set(["water", "todos"]));
  expect(kinds({ water: false })).toEqual(new Set(["streak", "todos"]));
  expect(kinds({ todos: false })).toEqual(new Set(["streak", "water"]));
});

test("what is not loaded, or is from yesterday, is left as it was", () => {
  expect(plan({ me: undefined, todos: undefined })).toEqual({
    reminders: [],
    unknown: ["streak", "water", "todos"],
  });
  expect(plan({ now: at("00:10", "2026-12-27") }).unknown).toEqual(["streak", "water"]);
  expect(plan({ me: undefined, switches: { ...ALL_ON, water: false } }).unknown).toEqual(["streak"]);
});

test("the break warning is quiet from the first minute of quiet hours to the last", () => {
  const quietAt = (hour: number, quiet = NIGHT) => isQuietNow(hour * HOUR, quiet);
  expect([22.5, 23, 0, 6.5, 7, 12].map((hour) => quietAt(hour))).toEqual([
    false,
    true,
    true,
    true,
    false,
    false,
  ]);
  expect(quietAt(1, { ...NIGHT, on: false })).toBe(false);
  expect(quietAt(14, { on: true, from: 13 * HOUR, to: 15 * HOUR })).toBe(true);
});

const timer = (minutes: number, since: string, day = TODAY) => ({ on: true, minutes, since: at(since, day) });

test("the water timer replaces the set times and keeps its rhythm whenever it is planned again", () => {
  const every = timer(45, "14:10");
  const planned = times("water", { now: at("14:10"), timer: every });
  expect(planned.slice(0, 3)).toEqual(["12-26 14:55", "12-26 15:40", "12-26 16:25"]);
  expect(times("water", { now: at("14:40"), timer: every }).slice(0, 3)).toEqual(planned.slice(0, 3));
  const reminders = only("water", { now: at("14:10"), timer: every });
  expect(new Set(reminders.map(({ id }) => id)).size).toBe(reminders.length);
  expect(reminders.every(({ id }) => id.startsWith("water-timer-"))).toBe(true);
});

test("a glass starts the water timer again", () => {
  const known = { timer: timer(30, "14:00"), me: { ...ME, water: { glasses: 1, cap: 6 } } };
  const [next] = only("water", { ...known, now: at("14:20"), lastGlassAt: at("14:20") });
  expect(next).toMatchObject({ at: at("14:50"), glasses: 1, left: 7 });
});

test("the water timer is silent at night and starts again in the morning", () => {
  const planned = times("water", { now: at("21:00"), timer: timer(30, "21:00") });
  expect(planned.slice(0, 4)).toEqual(["12-26 21:30", "12-26 22:00", "12-27 07:00", "12-27 07:30"]);
  const awake = times("water", {
    now: at("23:00"),
    timer: timer(30, "23:00"),
    quiet: { ...NIGHT, on: false },
  });
  expect(awake.slice(0, 2)).toEqual(["12-26 23:30", "12-27 07:00"]);
});

test.each([
  ["goal", { glasses: 5, cap: 6 }, 5],
  ["daily cap", { glasses: 6, cap: 6 }, 8],
])("the water timer waits for tomorrow after the %s", (_name, water, goal) => {
  const known = { now: at("15:00"), timer: timer(60, "15:00"), me: { ...ME, water }, goal };
  expect(times("water", known)[0]).toBe("12-27 07:00");
  expect(only("water", known)[0]).toMatchObject({ glasses: 0, left: goal });
});

test("switching water off also stops the water timer", () => {
  expect(times("water", { timer: timer(30, "07:00"), switches: { ...ALL_ON, water: false } })).toEqual([]);
});

test.each([
  ["12-26", "10:00", "17:00"],
  ["12-26", "17:00", "18:00"],
  ["12-26", "18:10", "19:30"],
  // An hour before quiet hours it is too late.
  ["12-26", "21:30", "17:00"],
  ["12-26", "23:30", "17:00"],
  ["12-27", "20:00", "17:00"],
])("a new to-do due on %s, written at %s, reminds at %s", (due, written, time) => {
  expect(clockOf(newTodoTime(`2026-${due}`, at(written), NIGHT))).toBe(time);
});

test("a time of day survives the way to the API and back", () => {
  expect(["00:00", "07:05", "23:59"].map((time) => clockOf(minutesFrom(time)))).toEqual([
    "00:00",
    "07:05",
    "23:59",
  ]);
});

test("one more reminder comes when they asked for it, also for a late to-do", () => {
  const late = todo("late", "2026-12-20");
  const nudge = (time: string, known: Partial<Known> = {}) =>
    only("todos", { todos: [late], todoNudges: { late: at(time) }, ...known });
  expect(nudge("15:00")).toEqual([
    {
      id: "todo-again-late",
      kind: "todos",
      at: at("15:00"),
      todos: [{ id: "late", title: "late" }],
      again: true,
    },
  ]);
  expect(nudge("06:30")).toEqual([]);
  expect(nudge("23:30")).toEqual([]);
  expect(nudge("15:00", { todos: [todo("late", "2026-12-20", TODAY)] })).toEqual([]);
  expect(nudge("15:00", { switches: { ...ALL_ON, todos: false } })).toEqual([]);
});

test("a time that has passed today means tomorrow", () => {
  expect(nextTime(at("16:20"), 17 * HOUR)).toBe(at("17:00"));
  expect(nextTime(at("16:20"), 16 * HOUR + 20)).toBe(at("16:20", "2026-12-27"));
  expect(nextTime(at("16:20"), 9 * HOUR)).toBe(at("09:00", "2026-12-27"));
});
