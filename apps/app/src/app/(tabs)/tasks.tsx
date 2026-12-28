import { useTranslation } from "react-i18next";
import { Text } from "react-native";

import { useDaily } from "@/daily";
import { DailyTasks } from "@/daily-tasks";
import { TYPE } from "@/design";
import { TabPage } from "@/tab-bar";
import { TodoList } from "@/todo-list";
import { useTodos } from "@/todos";
import { TourStop } from "@/tour-stops";

export default function TasksScreen() {
  const { t } = useTranslation();
  const daily = useDaily();
  const todos = useTodos();
  const refresh = async () => {
    await Promise.all([daily.refetch(), todos.refetch()]);
  };
  return (
    <TabPage onRefresh={refresh}>
      <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
        {t("tabs.tasks")}
      </Text>
      <TourStop stop="daily">
        <DailyTasks query={daily} />
      </TourStop>
      <TodoList query={todos} />
    </TabPage>
  );
}
