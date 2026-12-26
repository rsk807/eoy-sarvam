import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert, Text, View } from "react-native";

import { CoinPill } from "@/coins";
import { BackButton, RoundButton, TYPE, useGoBack } from "@/design";
import { QueryGate } from "@/me-gate";
import { AcceptedPill, PhotoCheck } from "@/photo-check";
import { ScenePage } from "@/scene";
import { dueText, useCheckPhoto, useDeleteTodo, useTodos } from "@/todos";
import type { Todo } from "@/todos";
import { Button, COINS, Icon, SafeArea } from "@/ui";

function Finished({ todo, earned }: { todo: Todo; earned: number }) {
  const router = useRouter();
  const coin = COINS[todo.currency];
  return (
    <ScenePage
      header={<AcceptedPill />}
      footer={<Button title="Done" onPress={() => router.dismissTo("/tasks")} />}
    >
      <View className="items-center gap-3">
        <View className={`h-24 w-24 items-center justify-center rounded-[28px] ${coin.soft}`}>
          <Icon name={coin.icon} size={44} color={coin.color} />
        </View>
        <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
          {earned > 0 ? `+${earned} ${coin.label}` : "Done"}
        </Text>
        <Text className={`max-w-[290px] text-center text-scene-soft ${TYPE.body}`}>
          {earned > 0
            ? todo.title
            : `${todo.title}. You've reached today's limit for paid to-dos, so this one paid nothing.`}
        </Text>
      </View>
    </ScenePage>
  );
}

function Prove({ todo, today }: { todo: Todo; today: string }) {
  const goBack = useGoBack();
  const check = useCheckPhoto(todo.id);
  const remove = useDeleteTodo();
  const confirmDelete = () =>
    Alert.alert("Delete this to-do?", todo.title, [
      { text: "Keep", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => remove.mutate(todo.id, { onSuccess: goBack }),
      },
    ]);

  if (check.data?.done) {
    return <Finished todo={todo} earned={check.data.earned} />;
  }
  const late = todo.due < today;
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between px-5 py-3">
        <View className="w-12">
          <BackButton onPress={goBack} />
        </View>
        <Text accessibilityRole="header" className={`text-ink ${TYPE.title}`}>
          Prove it
        </Text>
        <RoundButton icon="trash-2" label="Delete to-do" onPress={confirmDelete} />
      </View>
      <View className="gap-1 px-5 pb-4">
        <View className="flex-row items-start justify-between gap-2">
          <Text className={`flex-1 text-ink ${TYPE.headline}`}>{todo.title}</Text>
          <CoinPill currency={todo.currency} points={todo.reward} capped />
        </View>
        <Text className={`text-ink ${TYPE.body}`}>{todo.proof}</Text>
        <Text className={`${late ? "text-strength" : "text-ink-soft"} ${TYPE.note}`}>
          {late ? `Late · ${dueText(todo.due, today)}` : dueText(todo.due, today)}
        </Text>
      </View>
      <PhotoCheck check={check} problem={remove.error} />
    </SafeArea>
  );
}

export default function ProveTodoScreen() {
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const todos = useTodos();
  return (
    <View className="flex-1 bg-canvas">
      <QueryGate query={todos}>
        {(data) => {
          const todo = data.todos.find((item) => item.id === id);
          return todo ? (
            <Prove todo={todo} today={data.today} />
          ) : (
            <View className="flex-1 items-center justify-center gap-4 px-6">
              <Text className={`text-center text-ink ${TYPE.body}`}>This to-do no longer exists.</Text>
              <Button title="Back" kind="secondary" onPress={goBack} />
            </View>
          );
        }}
      </QueryGate>
    </View>
  );
}
