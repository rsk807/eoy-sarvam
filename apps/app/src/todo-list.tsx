import type { UseQueryResult } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { CoinPill } from "@/coins";
import { CARD, TYPE } from "@/design";
import { messageOf } from "@/me";
import { QueryGate } from "@/me-gate";
import { Segmented } from "@/segmented";
import { dueText } from "@/todos";
import type { Todo, Todos } from "@/todos";
import { COINS, ErrorText, Icon } from "@/ui";

const VIEWS = {
  today: { label: "Today", empty: "Nothing due today. Add one thing you want to get done." },
  upcoming: { label: "Upcoming", empty: "Nothing coming up." },
  done: { label: "Done", empty: "Finish a to-do and it shows up here." },
};
type ViewId = keyof typeof VIEWS;

const viewOf = ({ doneOn, due }: Todo, today: string): ViewId => {
  if (doneOn) {
    return "done";
  }
  return due > today ? "upcoming" : "today";
};

function TodoCard({ todo, today }: { todo: Todo; today: string }) {
  const router = useRouter();
  const { id, title, proof, currency, due, doneOn, reward } = todo;
  const late = !doneOn && due < today;
  const note = doneOn ? (doneOn === today ? "Done today" : "Done") : dueText(due, today);
  return (
    <Pressable
      accessibilityRole="button"
      disabled={doneOn !== null}
      onPress={() => router.navigate({ pathname: "/todo/[id]", params: { id } })}
      className={`flex-row items-start gap-3 p-4 active:opacity-70 ${CARD}`}
    >
      {doneOn ? (
        <Icon name="circle-check" size={24} color="#15803D" />
      ) : (
        <View className="h-6 w-6 rounded-full border-2" style={{ borderColor: COINS[currency].color }} />
      )}
      <View className="flex-1 gap-1">
        <View className="flex-row items-start justify-between gap-2">
          <Text className={`flex-1 ${doneOn ? "text-ink-soft" : "text-ink"} ${TYPE.title}`}>{title}</Text>
          <CoinPill currency={currency} points={reward} capped={!doneOn} />
        </View>
        {doneOn ? null : <Text className={`text-ink-soft ${TYPE.note}`}>{proof}</Text>}
        <Text className={`${late ? "text-strength" : "text-ink-soft"} ${TYPE.label}`}>
          {late ? `Late · ${note}` : note}
        </Text>
      </View>
    </Pressable>
  );
}

function Board({ data: { today, paid, todos } }: { data: Todos }) {
  const router = useRouter();
  const [view, setView] = useState<ViewId>("today");
  const inView = (id: ViewId) => todos.filter((todo) => viewOf(todo, today) === id);
  const options = (["today", "upcoming", "done"] as const).map((id) => {
    const count = inView(id).length;
    return { id, label: count > 0 ? `${VIEWS[id].label} (${count})` : VIEWS[id].label };
  });
  const shown = inView(view);
  return (
    <>
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            AI To-Dos
          </Text>
          <Text className={`text-ink-soft ${TYPE.note}`} style={{ fontVariant: ["tabular-nums"] }}>
            {paid.used} of {paid.limit} paid today
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New to-do"
          hitSlop={4}
          onPress={() => router.navigate("/todo/new")}
          className="h-10 flex-row items-center gap-1.5 rounded-full bg-ink pl-3 pr-4 active:opacity-80"
        >
          <Icon name="plus" size={18} color="#FFFFFF" />
          <Text className={`text-white ${TYPE.label}`}>New</Text>
        </Pressable>
      </View>
      <Segmented options={options} value={view} onChange={setView} />
      {shown.length === 0 ? (
        <Text className={`px-6 pt-8 text-center text-ink-soft ${TYPE.body}`}>{VIEWS[view].empty}</Text>
      ) : (
        shown.map((todo) => <TodoCard key={todo.id} todo={todo} today={today} />)
      )}
    </>
  );
}

export function TodoList({ query }: { query: UseQueryResult<Todos> }) {
  return (
    <QueryGate query={query}>
      {(data) => (
        <>
          {query.isError ? <ErrorText>{messageOf(query.error)}</ErrorText> : null}
          <Board data={data} />
        </>
      )}
    </QueryGate>
  );
}
