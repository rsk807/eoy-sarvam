import { useQuery } from "@tanstack/react-query";
import { applicationId } from "expo-application";
import { ActivityAction, startActivityAsync } from "expo-intent-launcher";
import {
  AndroidImportance,
  SchedulableTriggerInputTypes,
  cancelScheduledNotificationAsync,
  clearLastNotificationResponse,
  dismissNotificationAsync,
  getAllScheduledNotificationsAsync,
  getExactAlarmPermissionsAsync,
  getNotificationChannelAsync,
  getPermissionsAsync,
  getPresentedNotificationsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from "expo-notifications";
import type { NotificationRequest } from "expo-notifications";
import type { TFunction } from "i18next";
import { useEffect } from "react";
import { AppState } from "react-native";
import { z } from "zod";

import { EASY_MINUTES } from "@/easy-minutes";
import { REMINDER_KINDS, isQuiet, minutesOf } from "@/reminders";
import type { QuietHours, Reminder, ReminderPlan } from "@/reminders";
import { useSession } from "@/session";

const CHANNEL = "reminders";
/** Other notifications are planned by other parts of the app, so only ones with this in front are touched. */
const PREFIX = "reminder-";

const dataSchema = z.object({
  kind: z.enum(REMINDER_KINDS),
  at: z.number(),
  /** The only to-do that is due. */
  todoId: z.string().optional(),
});

const AGENT_CHANNEL = "agent";
/** Always the same, so a new alert replaces the old one. */
const AGENT_FINISHED = "agent-finished";

export const isAgentAlert = ({ identifier }: NotificationRequest) => identifier === AGENT_FINISHED;

const isReminder = ({ identifier }: NotificationRequest) => identifier.startsWith(PREFIX);

/** What a reminder is about. Undefined for any other notification. */
export const reminderIn = (request: NotificationRequest) =>
  isReminder(request) ? dataSchema.safeParse(request.content.data).data : undefined;

// Someone who has the app open does not need to be told to open it.
setNotificationHandler({
  handleNotification: ({ request }) => {
    const show = !isReminder(request) && !isAgentAlert(request);
    return Promise.resolve({
      shouldShowBanner: show,
      shouldShowList: show,
      shouldPlaySound: show,
      shouldSetBadge: false,
    });
  },
});

const contentOf = (reminder: Reminder, t: TFunction) => {
  switch (reminder.kind) {
    case "streak":
      return {
        title: t("reminders.streakTitle", { count: reminder.streak }),
        body: t("reminders.streakText"),
      };
    case "water":
      if (reminder.timed) {
        return {
          title: t("reminders.timerTitle"),
          body: t("reminders.glassesToGo", { count: reminder.left }),
        };
      }
      return {
        title: t("reminders.waterTitle"),
        body:
          reminder.glasses > 0
            ? t("reminders.waterText", { count: reminder.glasses })
            : t("reminders.waterFirst"),
      };
    case "todos": {
      const [first, ...others] = reminder.todos;
      if (first && reminder.again) {
        return {
          title: t("reminders.againTitle", { title: first.title }),
          body: t("reminders.againText", { minutes: EASY_MINUTES }),
        };
      }
      return first && others.length === 0
        ? { title: t("reminders.todoTitle", { title: first.title }), body: t("reminders.todoText") }
        : {
            title: t("reminders.todosTitle", { count: reminder.todos.length }),
            body: reminder.todos.map(({ title }) => title).join(", "),
          };
    }
  }
};

const requestOf = (reminder: Reminder, t: TFunction) => {
  const { id, kind, at } = reminder;
  const todoId = reminder.kind === "todos" && reminder.todos.length === 1 ? reminder.todos[0]?.id : undefined;
  return {
    identifier: PREFIX + id,
    content: {
      ...contentOf(reminder, t),
      // Without a group, Android bundles it with the blocker's own notification, and a tap on that only opens the app.
      threadIdentifier: PREFIX + kind,
      data: { kind, at, ...(todoId ? { todoId } : null) },
    },
    trigger: { type: SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL } as const,
  };
};

/** The plan that Android has now. */
let applied: string | undefined;
let last: Promise<void> = Promise.resolve();
/** One at a time, or an older plan could finish after a newer one. */
const inTurn = (task: () => Promise<void>) => {
  last = last.then(task).catch((error: unknown) => {
    applied = undefined;
    console.error("Reminders were not updated:", error);
  });
  return last;
};

const isOnTime = async () => (await getExactAlarmPermissionsAsync()).granted;

/** Makes Android's list of reminders the same as the plan. */
export const applyPlan = ({ reminders, unknown }: ReminderPlan, quiet: QuietHours, t: TFunction) =>
  inTurn(async () => {
    const requests = reminders.map((reminder) => requestOf(reminder, t));
    // Android keeps the timing a reminder was planned with, so plan them again once they may be exact.
    const plan = JSON.stringify([requests, unknown, quiet, await isOnTime()]);
    if (plan === applied || useSession.getState().status !== "signedIn") {
      return;
    }
    await setNotificationChannelAsync(CHANNEL, {
      name: t("reminders.section"),
      importance: AndroidImportance.DEFAULT,
    });
    const wanted = new Set(requests.map(({ identifier }) => identifier));
    const stays = (request: NotificationRequest) => {
      const data = reminderIn(request);
      return (
        wanted.has(request.identifier) ||
        (data !== undefined && unknown.includes(data.kind) && !isQuiet(minutesOf(new Date(data.at)), quiet))
      );
    };
    for (const request of await getAllScheduledNotificationsAsync()) {
      if (isReminder(request) && !stays(request)) {
        await cancelScheduledNotificationAsync(request.identifier);
      }
    }
    for (const request of requests) {
      // Android would show one from the past right away.
      if (request.trigger.date > Date.now()) {
        await scheduleNotificationAsync(request);
      }
    }
    applied = plan;
  });

/** Also takes away what is showing, so the next account does not see it. */
export const cancelReminders = () =>
  inTurn(async () => {
    applied = undefined;
    clearLastNotificationResponse();
    const planned = await getAllScheduledNotificationsAsync();
    const showing = await getPresentedNotificationsAsync();
    await Promise.all([
      ...planned.filter(isReminder).map(({ identifier }) => cancelScheduledNotificationAsync(identifier)),
      ...showing
        .filter(({ request }) => isReminder(request) || isAgentAlert(request))
        .map(({ request }) => dismissNotificationAsync(request.identifier)),
    ]);
  });

export const alertAgentFinished = async (seconds: number, t: TFunction) => {
  await setNotificationChannelAsync(AGENT_CHANNEL, {
    name: t("reminders.agent"),
    // It has to show on top of the app they are in, and Android never lets us raise this later.
    importance: AndroidImportance.HIGH,
  });
  await scheduleNotificationAsync({
    identifier: AGENT_FINISHED,
    content: {
      title: t("recap.alertTitle", { minutes: Math.round(seconds / 60) }),
      body: t("recap.alertText"),
      threadIdentifier: AGENT_FINISHED,
    },
    trigger: { channelId: AGENT_CHANNEL },
  });
};

export const clearAgentAlert = () => dismissNotificationAsync(AGENT_FINISHED);

/** What the blocker posts when it covers an app. Our screen says the same, so it can go. */
const BLOCKER_NOTIFICATION = "expo-notifications://foreign_notifications?id=9002";
const BREAK_CHANNEL = "breaks";
const BREAK_WARNING = "break-warning";

export const warnBreakEnds = async (t: TFunction) => {
  await setNotificationChannelAsync(BREAK_CHANNEL, {
    name: t("reminders.breaks"),
    // It has to show on top of the app they are in.
    importance: AndroidImportance.HIGH,
    sound: null,
  });
  await scheduleNotificationAsync({
    identifier: BREAK_WARNING,
    content: {
      title: t("reminders.breakWarning"),
      body: t("reminders.breakWarningText"),
      threadIdentifier: BREAK_WARNING,
    },
    trigger: { channelId: BREAK_CHANNEL },
  });
};

/** Once our screen says that the break is over, no notification has to. */
export const clearBreakNotifications = () =>
  Promise.all([BLOCKER_NOTIFICATION, BREAK_WARNING].map((id) => dismissNotificationAsync(id)));

const readAccess = async () => {
  if (!(await getPermissionsAsync()).granted) {
    return "denied" as const;
  }
  const channel = await getNotificationChannelAsync(CHANNEL);
  return channel?.importance === AndroidImportance.NONE ? ("channelOff" as const) : ("allowed" as const);
};

const useAndroidSetting = <Value>(name: string, read: () => Promise<Value>) => {
  const { data, refetch } = useQuery({ queryKey: [name], queryFn: read });
  useEffect(() => {
    // Android's settings report nothing back.
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void refetch();
      }
    });
    return () => subscription.remove();
  }, [refetch]);
  return { data, refetch };
};

/** Whether Android shows our reminders. */
export const useReminderAccess = () => useAndroidSetting("reminder-access", readAccess);

/** Whether Android shows them at the exact time, and not up to an hour later. */
export const useOnTime = () => useAndroidSetting("reminders-on-time", isOnTime);

export const openChannelSettings = () =>
  startActivityAsync(ActivityAction.CHANNEL_NOTIFICATION_SETTINGS, {
    extra: {
      "android.provider.extra.APP_PACKAGE": applicationId,
      "android.provider.extra.CHANNEL_ID": CHANNEL,
    },
  });
