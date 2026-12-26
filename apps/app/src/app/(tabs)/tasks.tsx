import { TabPage } from "@/tab-bar";
import { TodoList } from "@/todo-list";
import { useTodos } from "@/todos";

export default function TasksScreen() {
  const todos = useTodos();
  const refresh = async () => {
    await todos.refetch();
  };
  return (
    <TabPage onRefresh={refresh}>
      <TodoList query={todos} />
    </TabPage>
  );
}
