import { addDays, addWeeks, isWeekend, subMinutes } from "date-fns";
import {
  AndroidImportance,
  SchedulableTriggerInputTypes,
  cancelScheduledNotificationAsync,
  getExactAlarmPermissionsAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
} from "expo-notifications";
import type { NotificationTriggerInput } from "expo-notifications";

import { HYDRATION_SLOTS, STREAK_SAVER_HOUR, isSilenced, readAlertSetting } from "@/alert-prefs";
import { FriendlyError } from "@/me";
import type { Todo } from "@/todos";

type Schedule = Pick<Todo, "dueAt" | "alert" | "snoozedUntil">;

const ALARM = { importance: AndroidImportance.MAX, vibrationPattern: [0, 400, 200, 400] };

// Android never lets an app change the sound of a channel, so each sound has a channel of its own.
const createChannels = () =>
  Promise.all([
    setNotificationChannelAsync("reminders", {
      name: "To-do reminders",
      importance: AndroidImportance.DEFAULT,
    }),
    setNotificationChannelAsync("reminders-quiet", {
      name: "To-do reminders in quiet hours",
      importance: AndroidImportance.LOW,
    }),
    setNotificationChannelAsync("alarms", { name: "Priority alarms", ...ALARM }),
    setNotificationChannelAsync("alarms-silent", {
      name: "Priority alarms without sound",
      ...ALARM,
      sound: null,
    }),
    setNotificationChannelAsync("nudges", {
      name: "Streak and water nudges",
      importance: AndroidImportance.DEFAULT,
    }),
  ]);

const channelFor = ({ alert }: Schedule, hour: number) => {
  if (alert.mode === "alarm") {
    return readAlertSetting("alarmSound") ? "alarms" : "alarms-silent";
  }
  return isSilenced(hour) ? "reminders-quiet" : "reminders";
};

export const reminderPermissions = async () => {
  const [notifications, alarms] = await Promise.all([getPermissionsAsync(), getExactAlarmPermissionsAsync()]);
  return { notifications: notifications.granted, alarms: alarms.granted };
};

/** Runs something that needs notifications, and explains it when the phone says no. */
const withPhone = async <Result>(run: () => Promise<Result>) => {
  try {
    await createChannels();
    const { granted, canAskAgain } = await getPermissionsAsync();
    if (!granted && !(canAskAgain && (await requestPermissionsAsync()).granted)) {
      throw new FriendlyError("Your phone can't remind you while notifications are off for this app.");
    }
    return await run();
  } catch (error) {
    throw error instanceof FriendlyError
      ? error
      : new FriendlyError("Your phone refused the reminder. Try again.", { cause: error });
  }
};

/** When a repeating to-do is due next, or null when it does not repeat. */
export const nextDue = ({ dueAt, alert }: Schedule, after: Date) => {
  if (dueAt === null || alert.repeat === "once") {
    return null;
  }
  const step = (date: Date) => (alert.repeat === "weekly" ? addWeeks(date, 1) : addDays(date, 1));
  let due = new Date(dueAt);
  while (due <= after || (alert.repeat === "weekdays" && isWeekend(due))) {
    due = step(due);
  }
  return due;
};

/** When the phone reminds next. In the past when a to-do that does not repeat is late. */
export const nextReminder = (todo: Schedule, now: Date) => {
  const { dueAt, alert, snoozedUntil } = todo;
  if (dueAt === null) {
    return null;
  }
  const snoozed = snoozedUntil === null ? null : new Date(snoozedUntil);
  if (alert.repeat === "once") {
    return snoozed ?? subMinutes(new Date(dueAt), alert.leadMinutes);
  }
  if (snoozed && snoozed > now) {
    return snoozed;
  }
  const due = nextDue(todo, new Date(now.getTime() + alert.leadMinutes * 60_000));
  return due && subMinutes(due, alert.leadMinutes);
};

const repeatingTriggers = (todo: Schedule & { dueAt: string }): Array<NotificationTriggerInput> => {
  const due = new Date(todo.dueAt);
  const date = subMinutes(due, todo.alert.leadMinutes);
  const hour = date.getHours();
  const time = { channelId: channelFor(todo, hour), hour, minute: date.getMinutes() };
  // A reminder shortly before a to-do at midnight belongs to the day before.
  const shift = date.getDay() === due.getDay() ? 0 : 1;
  const weekly = (dueDay: number) => ({
    type: SchedulableTriggerInputTypes.WEEKLY as const,
    // Expo counts from Sunday as 1.
    weekday: ((dueDay - shift + 7) % 7) + 1,
    ...time,
  });
  switch (todo.alert.repeat) {
    case "daily":
      return [{ type: SchedulableTriggerInputTypes.DAILY, ...time }];
    case "weekdays":
      return [1, 2, 3, 4, 5].map(weekly);
    case "weekly":
      return [weekly(due.getDay())];
    case "once":
      return [];
  }
};

const triggersFor = (todo: Schedule): Array<NotificationTriggerInput> => {
  const { dueAt, alert, snoozedUntil } = todo;
  if (dueAt === null) {
    return [];
  }
  const once =
    alert.repeat === "once" ? nextReminder(todo, new Date()) : snoozedUntil && new Date(snoozedUntil);
  const triggers = repeatingTriggers({ ...todo, dueAt });
  if (once && once.getTime() > Date.now()) {
    triggers.push({
      type: SchedulableTriggerInputTypes.DATE,
      channelId: channelFor(todo, once.getHours()),
      date: once,
    });
  }
  return triggers;
};

export const cancelReminders = async (ids: ReadonlyArray<string>) => {
  try {
    await Promise.all(ids.map((id) => cancelScheduledNotificationAsync(id)));
  } catch (error) {
    throw new FriendlyError("Your phone didn't remove the old reminder. Try again.", { cause: error });
  }
};

/** Plans the phone notifications for a to-do and returns their ids. They work offline. */
export const planReminders = (todo: Todo): Promise<Array<string>> => {
  const triggers = triggersFor(todo);
  if (triggers.length === 0) {
    return Promise.resolve([]);
  }
  return withPhone(() =>
    Promise.all(
      triggers.map((trigger) =>
        scheduleNotificationAsync({
          content: {
            title: todo.title,
            body: todo.points > 0 ? "Finish it and prove it to earn your coins." : "Time to get this done.",
            data: { todoId: todo.id },
          },
          trigger,
        }),
      ),
    ),
  );
};

const hydrationId = (hour: number) => `hydration-${hour}`;

const NUDGES = [
  {
    identifier: "streak-saver",
    setting: "streakSaver" as const,
    hour: STREAK_SAVER_HOUR,
    title: "Keep your streak",
    body: "One small task before midnight is enough.",
  },
  ...HYDRATION_SLOTS.map((hour) => ({
    identifier: hydrationId(hour),
    setting: "hydration" as const,
    hour,
    title: "Time for some water",
    body: "Drink a glass and log it.",
  })),
];

export const cancelNudges = () => cancelReminders(NUDGES.map(({ identifier }) => identifier));

/** Plans the daily nudges that are switched on and outside quiet hours, and removes the others. */
export const planNudges = async () => {
  const wanted = NUDGES.filter(({ setting, hour }) => readAlertSetting(setting) && !isSilenced(hour));
  await cancelNudges();
  if (wanted.length === 0) {
    return;
  }
  await withPhone(() =>
    Promise.all(
      wanted.map(({ identifier, hour, title, body }) =>
        scheduleNotificationAsync({
          identifier,
          content: { title, body },
          trigger: { type: SchedulableTriggerInputTypes.DAILY, channelId: "nudges", hour, minute: 0 },
        }),
      ),
    ),
  );
};
