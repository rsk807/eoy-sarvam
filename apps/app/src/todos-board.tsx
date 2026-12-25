import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { BoardHeader } from "@/board-header";
import { CoinPill } from "@/coins";
import { CARD, TYPE } from "@/design";
import { dueText } from "@/due-text";
import { FilterTabs } from "@/filter-tabs";
import { REWARDED_TODOS_A_DAY } from "@/rewards";
import { byDueDate, canStillEarn, isForToday, isUpcoming, rewardedToday, useTodos } from "@/todos";
import type { Todo } from "@/todos";
import { Button, COINS, Icon } from "@/ui";

type Filter = "today" | "upcoming" | "done";

const EMPTY: Record<Filter, { title: string; text: string }> = {
  today: { title: "Nothing to do today", text: "Add a to-do and AI decides how many coins it is worth." },
  upcoming: { title: "Nothing planned", text: "To-dos with a later date show up here." },
  done: { title: "Nothing done yet", text: "Prove a to-do to move it here." },
};

function OpenTodo({ todo, capped }: { todo: Todo; capped: boolean }) {
  const router = useRouter();
  const { id, title, currency, dueAt, alert } = todo;
  const points = capped ? 0 : todo.points;
  const alarm = dueAt !== null && alert.mode === "alarm";
  const when =
    dueAt === null
      ? "Add a time"
      : [dueText(dueAt), alarm ? "Alarm" : "Reminder", alert.shield ? "Shield" : ""]
          .filter(Boolean)
          .join(" · ");
  return (
    <View className={`flex-row items-start gap-2 p-3 ${CARD}`}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`Prove ${title}`}
        accessibilityState={{ checked: false }}
        hitSlop={12}
        onPress={() => router.push({ pathname: "/todos/[id]/proof", params: { id } })}
        className="mt-0.5 h-6 w-6 rounded-full border-2 active:opacity-60"
        style={{ borderColor: points > 0 ? COINS[currency].color : "#D6D2C7" }}
      />
      <View className="flex-1 gap-1">
        <View className="flex-row items-start justify-between gap-2">
          <Text className={`flex-1 text-ink ${TYPE.title}`}>{title}</Text>
          <CoinPill currency={currency} points={points} look="code" capped={capped} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Changes the date and the alert"
          hitSlop={{ top: 14, bottom: 16, right: 12 }}
          onPress={() => router.push({ pathname: "/todos/schedule", params: { id } })}
          className="flex-row items-center gap-1.5 self-start active:opacity-60"
        >
          <Icon name={alarm ? "alarm-clock" : "bell"} size={14} color={alarm ? "#D97706" : "#5A6070"} />
          <Text
            className={`font-code text-[12px] leading-[18px] ${alarm ? "text-strength" : "text-ink-soft"}`}
          >
            {when}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function DoneTodo({ todo: { title, currency, points }, doneAt }: { todo: Todo; doneAt: string }) {
  return (
    <View
      accessible
      className="flex-row items-center justify-between gap-2 rounded-[20px] border border-line bg-card p-3 opacity-80"
    >
      <View className="flex-1 flex-row items-center gap-2">
        <View className="h-6 w-6 items-center justify-center rounded-full bg-good">
          <Icon name="check" size={14} color="#FFFFFF" />
        </View>
        <View className="flex-1">
          <Text className={`text-ink line-through ${TYPE.title}`}>{title}</Text>
          <Text className="font-code text-[12px] leading-[18px] text-ink-soft">
            {dueText(doneAt)} · Completed
          </Text>
        </View>
      </View>
      <CoinPill currency={currency} points={points} look="code" />
    </View>
  );
}

function EmptyList({ filter }: { filter: Filter }) {
  const router = useRouter();
  const { title, text } = EMPTY[filter];
  return (
    <View className={`items-center gap-3 px-4 py-6 ${CARD}`}>
      <View className="h-12 w-12 items-center justify-center rounded-2xl bg-mind-soft">
        <Icon name="list-todo" size={24} color="#2F54EB" />
      </View>
      <View className="gap-1">
        <Text className={`text-center text-ink ${TYPE.title}`}>{title}</Text>
        <Text className={`text-center text-ink-soft ${TYPE.note}`}>{text}</Text>
      </View>
      {filter === "done" ? null : (
        <Button title="New to-do" icon="plus" onPress={() => router.push("/todos/new")} />
      )}
    </View>
  );
}

export function TodosBoard() {
  const todos = useTodos((state) => state.todos);
  const [filter, setFilter] = useState<Filter>("today");
  const today = todos.filter(isForToday).toSorted(byDueDate);
  const upcoming = todos.filter(isUpcoming).toSorted(byDueDate);
  const done = todos
    .flatMap((todo) => (todo.doneAt === null ? [] : [{ todo, doneAt: todo.doneAt }]))
    .toSorted((a, b) => b.doneAt.localeCompare(a.doneAt));
  const capped = !canStillEarn(todos);
  const counts = { today: today.length, upcoming: upcoming.length, done: done.length };

  return (
    <>
      <View className="gap-2">
        <BoardHeader board="todos" labels={{ habits: "Habits", todos: "To-Dos" }} addLabel="New">
          <View
            accessible
            accessibilityLabel={`${rewardedToday(todos)} of ${REWARDED_TODOS_A_DAY} rewarded to-dos done today`}
            className="rounded-full border border-mind/20 bg-mind-soft px-2 py-1"
          >
            <Text className="font-code text-[11px] leading-4 text-mind">
              {rewardedToday(todos)}/{REWARDED_TODOS_A_DAY} Today
            </Text>
          </View>
        </BoardHeader>
        <FilterTabs
          label="Which to-dos to show"
          value={filter}
          onChange={setFilter}
          options={[
            { id: "today", title: `Today (${counts.today})` },
            { id: "upcoming", title: `Upcoming (${counts.upcoming})` },
            { id: "done", title: `Done (${counts.done})` },
          ]}
        />
      </View>
      <View className="gap-2">
        {counts[filter] === 0 ? <EmptyList filter={filter} /> : null}
        {filter === "today"
          ? today.map((todo) => <OpenTodo key={todo.id} todo={todo} capped={capped} />)
          : null}
        {filter === "upcoming"
          ? upcoming.map((todo) => <OpenTodo key={todo.id} todo={todo} capped={false} />)
          : null}
        {filter === "done"
          ? done.map(({ todo, doneAt }) => <DoneTodo key={todo.id} todo={todo} doneAt={doneAt} />)
          : null}
      </View>
    </>
  );
}
