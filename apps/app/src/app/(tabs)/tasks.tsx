import { useLocalSearchParams } from "expo-router";

import { HabitsBoard } from "@/habits-board";
import { MeGate } from "@/me-gate";
import { TabPage } from "@/tab-bar";
import { TodosBoard } from "@/todos-board";

export default function TasksScreen() {
  const { board } = useLocalSearchParams<{ board?: string }>();
  return (
    <TabPage key={board}>
      {board === "todos" ? <TodosBoard /> : <MeGate>{(me) => <HabitsBoard water={me.water} />}</MeGate>}
    </TabPage>
  );
}
