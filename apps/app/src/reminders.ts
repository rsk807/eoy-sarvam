import {
  AndroidImportance,
  SchedulableTriggerInputTypes,
  cancelScheduledNotificationAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
} from "expo-notifications";
import type { NotificationTriggerInput } from "expo-notifications";

import type { Todo } from "@/todos";

const CHANNELS = { standard: "reminders", alarm: "alarms" } as const;
const WEEKDAYS = [2, 3, 4, 5, 6];

const createChannels = () =>
  Promise.all([
    setNotificationChannelAsync(CHANNELS.standard, {
      name: "To-do reminders",
      importance: AndroidImportance.DEFAULT,
    }),
    setNotificationChannelAsync(CHANNELS.alarm, {
      name: "Priority alarms",
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400],
    }),
  ]);

const triggersFor = ({ dueAt, alert }: Todo): Array<NotificationTriggerInput> => {
  if (dueAt === null) {
    return [];
  }
  const date = new Date(new Date(dueAt).getTime() - alert.leadMinutes * 60_000);
  const channelId = CHANNELS[alert.mode];
  const time = { channelId, hour: date.getHours(), minute: date.getMinutes() };
  switch (alert.repeat) {
    case "daily":
      return [{ type: SchedulableTriggerInputTypes.DAILY, ...time }];
    case "weekdays":
      return WEEKDAYS.map((weekday) => ({ type: SchedulableTriggerInputTypes.WEEKLY, weekday, ...time }));
    case "weekly":
      return [{ type: SchedulableTriggerInputTypes.WEEKLY, weekday: date.getDay() + 1, ...time }];
    case "once":
      return date.getTime() > Date.now()
        ? [{ type: SchedulableTriggerInputTypes.DATE, channelId, date }]
        : [];
  }
};

export const cancelReminders = (ids: ReadonlyArray<string>) =>
  Promise.all(ids.map((id) => cancelScheduledNotificationAsync(id)));

/** Plans the phone notifications for a to-do and returns their ids. They work offline. */
export const planReminders = async (todo: Todo) => {
  const triggers = triggersFor(todo);
  if (triggers.length === 0) {
    return [];
  }
  await createChannels();
  return Promise.all(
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
  );
};
