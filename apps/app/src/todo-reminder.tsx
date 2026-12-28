import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { minutesText, pickTime } from "@/clock-time";
import { TYPE } from "@/design";
import { TODOS_AT, isQuiet, todoTime } from "@/reminders";
import { useLanguage, useSettings } from "@/settings";
import { Icon } from "@/ui";

/** When the reminder for a to-do comes, and why it does not when it will not. */
export function TodoReminder({
  due,
  minutes = TODOS_AT,
  isNew = false,
  onPick,
}: {
  /** The day it is due, as YYYY-MM-DD. */
  due: string;
  minutes: number | undefined;
  /** For a to-do that is not saved yet. */
  isNew?: boolean;
  onPick: (minutes: number) => void;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const { reminders, quietHours } = useSettings();
  const [now] = useState(Date.now);
  // The reminder of a saved one has most likely come already.
  const [saved] = useState(isNew ? undefined : minutes);
  const time = minutesText(minutes, language);
  const problem = !reminders.todos
    ? t("todos.remindOff")
    : minutes !== saved && todoTime(due, minutes) <= now
      ? t("todos.remindPassed")
      : isQuiet(minutes, quietHours)
        ? t("todos.remindQuiet")
        : undefined;
  return (
    <View className="gap-1">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t("todos.remindAt")}, ${time}`}
        onPress={() => pickTime(minutes, onPick)}
        className="min-h-12 flex-row items-center gap-2 active:opacity-70"
      >
        <Icon name="bell-ring" size={18} color="ink-soft" />
        <Text className={`flex-1 text-ink-soft ${TYPE.note}`}>{t("todos.remindAt")}</Text>
        <Text className={`text-mind ${TYPE.label}`}>{time}</Text>
      </Pressable>
      {problem ? <Text className={`text-strength ${TYPE.note}`}>{problem}</Text> : null}
    </View>
  );
}
