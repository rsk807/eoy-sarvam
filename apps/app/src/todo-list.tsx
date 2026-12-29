import type { UseQueryResult } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { minutesText } from "@/clock-time";
import { CoinPill } from "@/coins";
import { useColor } from "@/colors";
import { CARD, TYPE } from "@/design";
import { EASY_MINUTES } from "@/easy-minutes";
import { Emoji } from "@/emoji";
import { messageOf, useReward } from "@/me";
import { QueryGate } from "@/me-gate";
import { isStuck } from "@/put-off";
import { SectionTitle } from "@/section-title";
import { Segmented } from "@/segmented";
import { useLanguage, useSettings } from "@/settings";
import { dueText } from "@/todos";
import type { Todo, Todos } from "@/todos";
import type { Stop } from "@/tour-steps";
import { TourStop, useStop } from "@/tour-stops";
import { COINS, ErrorText, Icon } from "@/ui";

const VIEWS = ["today", "upcoming", "done"] as const;
type ViewId = (typeof VIEWS)[number];

const viewOf = ({ doneOn, due }: Todo, today: string): ViewId => {
  if (doneOn) {
    return "done";
  }
  return due > today ? "upcoming" : "today";
};

function TodoCard({ todo, today, stop }: { todo: Todo; today: string; stop: Stop | undefined }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const router = useRouter();
  const payNow = useReward();
  const { id, title, proof, currency, due, doneOn, reward } = todo;
  const ring = useColor(COINS[currency].color);
  const late = !doneOn && due < today;
  const remindAt = useSettings((settings) => settings.todoTimes[id]);
  const stuck = isStuck(
    todo,
    today,
    useSettings((settings) => settings.todoDeferrals[id]),
  );
  const note = doneOn
    ? t(doneOn === today ? "todos.doneToday" : "todos.done")
    : dueText(due, today, t, language);
  return (
    <Pressable
      ref={useStop(stop)}
      accessibilityRole="button"
      disabled={doneOn !== null}
      onPress={() => router.navigate({ pathname: "/todo/[id]", params: { id } })}
      className={`flex-row items-start gap-3 p-4 active:opacity-70 ${CARD}`}
    >
      {doneOn ? (
        <Icon name="circle-check" size={24} color="good" />
      ) : (
        <View className="h-6 w-6 rounded-full border-2" style={{ borderColor: ring }} />
      )}
      <View className="flex-1 gap-1">
        <View className="flex-row items-start justify-between gap-2">
          <Text className={`flex-1 ${doneOn ? "text-ink-soft" : "text-ink"} ${TYPE.title}`}>{title}</Text>
          <CoinPill currency={currency} points={doneOn ? reward : payNow(reward)} capped={!doneOn} />
        </View>
        {doneOn ? null : <Text className={`text-ink-soft ${TYPE.note}`}>{proof}</Text>}
        <Text className={`${late ? "text-strength" : "text-ink-soft"} ${TYPE.label}`}>
          {late ? t("todos.late", { due: note }) : note}
          {!doneOn && !late && remindAt !== undefined ? ` · ${minutesText(remindAt, language)}` : null}
        </Text>
        {stuck ? (
          <View className="flex-row items-center gap-1.5 pt-1">
            <Icon name="hourglass" size={14} color="ink-soft" />
            <Text className={`flex-1 text-ink-soft ${TYPE.note}`}>
              {t("pause.startShort", { minutes: EASY_MINUTES })}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function Board({ data: { today, paid, todos } }: { data: Todos }) {
  const { t } = useTranslation();
  const [view, setView] = useState<ViewId>("today");
  const inView = (id: ViewId) => todos.filter((todo) => viewOf(todo, today) === id);
  const options = VIEWS.map((id) => {
    const count = inView(id).length;
    const label = t(`todos.${id}`);
    return { id, label: count > 0 ? `${label} (${count})` : label };
  });
  const shown = inView(view);
  return (
    <>
      <View className="pt-3">
        <SectionTitle title={t("todos.title")}>
          <Text
            className={`shrink text-right text-ink-soft ${TYPE.note}`}
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {t("todos.paidToday", paid)}
          </Text>
        </SectionTitle>
      </View>
      <TourStop stop="board">
        <Segmented options={options} value={view} onChange={setView} />
      </TourStop>
      {shown.length === 0 ? (
        <View className="items-center gap-3 px-6 pt-10">
          <Emoji name="sprout" size={120} />
          <Text className={`text-center text-ink-soft ${TYPE.body}`}>{t(`todos.${view}Empty`)}</Text>
        </View>
      ) : (
        shown.map((todo, index) => (
          <TodoCard key={todo.id} todo={todo} today={today} stop={index === 0 ? "proof" : undefined} />
        ))
      )}
    </>
  );
}

export function TodoList({ query }: { query: UseQueryResult<Todos> }) {
  const { t } = useTranslation();
  return (
    <QueryGate query={query}>
      {(data) => (
        <>
          {query.isError ? <ErrorText>{messageOf(query.error, t)}</ErrorText> : null}
          <Board data={data} />
        </>
      )}
    </QueryGate>
  );
}
