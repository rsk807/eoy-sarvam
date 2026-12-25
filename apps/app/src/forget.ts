import { useAlertSettings } from "@/alert-settings";
import { forgetClaims } from "@/calls";
import { useReadAlerts } from "@/read-alerts";
import { useReadingProgress } from "@/reading";
import { useSettings } from "@/settings";
import { useTodos } from "@/todos";
import { useWater } from "@/water";
import { useWorkout } from "@/workout";

/** Removes everything this phone keeps about the user, and their planned reminders. */
export const forgetUser = async () => {
  await useTodos.getState().reset();
  await useAlertSettings.getState().reset();
  useWater.getState().reset();
  useReadAlerts.getState().reset();
  useReadingProgress.getState().reset();
  useWorkout.getState().end();
  forgetClaims();
  useSettings.getState().reset();
};
