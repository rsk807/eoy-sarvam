import { useLastNotificationResponse, clearLastNotificationResponse } from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppState } from "react-native";

import { useMe } from "@/me";
import { applyPlan, cancelReminders, isAgentAlert, reminderIn } from "@/notifications";
import { planReminders } from "@/reminders";
import { useSettings } from "@/settings";
import { useTodos } from "@/todos";
import { useTargetGlasses } from "@/water";

/** Plans the reminders again whenever something about them changes. */
const usePlan = () => {
  const { t } = useTranslation();
  const me = useMe(0).data;
  const todos = useTodos().data?.todos;
  const goal = useTargetGlasses();
  const switches = useSettings((settings) => settings.reminders);
  const quiet = useSettings((settings) => settings.quietHours);
  const timer = useSettings((settings) => settings.waterTimer);
  const todoTimes = useSettings((settings) => settings.todoTimes);
  const todoNudges = useSettings((settings) => settings.todoNudges);
  const lastGlassAt = useSettings((settings) => settings.lastGlassAt);
  const [openedAt, setOpenedAt] = useState(Date.now);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        setOpenedAt(Date.now());
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const now = Math.max(openedAt, Date.now());
    void applyPlan(
      planReminders({ now, me, todos, goal, lastGlassAt, switches, todoTimes, todoNudges, timer, quiet }),
      quiet,
      t,
    );
  }, [openedAt, me, todos, goal, lastGlassAt, switches, todoTimes, todoNudges, timer, quiet, t]);
};

/** The tap arrives before the app is in front, and what fades in on a screen opened then can stay invisible. */
const whenActive = (task: () => void) => {
  if (AppState.currentState === "active") {
    task();
    return undefined;
  }
  const subscription = AppState.addEventListener("change", (state) => {
    if (state === "active") {
      subscription.remove();
      task();
    }
  });
  return () => subscription.remove();
};

/** Opens what the notification was about, also when the tap started the app. */
const useTaps = () => {
  const router = useRouter();
  const response = useLastNotificationResponse();
  useEffect(() => {
    const request = response?.notification.request;
    if (request && isAgentAlert(request)) {
      return whenActive(() => {
        clearLastNotificationResponse();
        router.navigate("/agent-finished");
      });
    }
    const reminder = request ? reminderIn(request) : undefined;
    if (!reminder) {
      return undefined;
    }
    // Otherwise a second tap on the same reminder does nothing.
    clearLastNotificationResponse();
    switch (reminder.kind) {
      case "streak":
        router.navigate("/quick-add");
        break;
      case "water":
        router.dismissTo("/");
        break;
      case "todos":
        if (reminder.todoId) {
          router.navigate({ pathname: "/todo/[id]", params: { id: reminder.todoId } });
        } else {
          router.navigate("/tasks");
        }
    }
    return undefined;
  }, [response, router]);
};

function Planner() {
  usePlan();
  useTaps();
  return null;
}

/** Keeps the reminders of whoever is signed in, and none for anyone else. */
export function Reminders({ active }: { active: boolean }) {
  useEffect(() => {
    if (!active) {
      void cancelReminders();
    }
  }, [active]);
  return active ? <Planner /> : null;
}
