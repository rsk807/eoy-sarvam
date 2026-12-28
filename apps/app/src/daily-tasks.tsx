import type { UseQueryResult } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { isDone, useDailyBonus } from "@/daily";
import type { Daily, DailyTask } from "@/daily";
import { TYPE } from "@/design";
import { messageOf, useReward } from "@/me";
import type { Currency } from "@/me";
import { QueryGate } from "@/me-gate";
import { SectionTitle } from "@/section-title";
import { useTodos } from "@/todos";
import { COINS, Card, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";

const LOOKS: Record<DailyTask["id"], { icon: IconName; currency: Currency }> = {
  read: { icon: "book", currency: "mind" },
  water: { icon: "water", currency: "health" },
  gym: { icon: "gym", currency: "strength" },
  quiz: { icon: "quiz", currency: "mind" },
  todo: { icon: "todo", currency: "mind" },
  call: { icon: "call", currency: "charisma" },
  maths: { icon: "maths", currency: "mind" },
};

/** What is left to do, or what it pays. */
const useNote = ({ rewards, maths }: Daily) => {
  const { t } = useTranslation();
  const reward = useReward();
  return (task: DailyTask) => {
    if (isDone(task)) {
      return t("common.done");
    }
    switch (task.id) {
      case "water":
        return t("daily.soFar", { done: task.done, target: task.target });
      case "maths":
        return t("daily.solve", maths);
      case "todo":
        return t("daily.anyTodo");
      default:
        return t("daily.earns", {
          points: reward(rewards[task.id]),
          coin: t(`coins.${LOOKS[task.id].currency}`),
        });
    }
  };
};

/** Goes straight to the task. */
const useStart = () => {
  const router = useRouter();
  const { data } = useTodos();
  return (id: DailyTask["id"]) => {
    switch (id) {
      case "water":
        return router.navigate("/water");
      case "read":
      case "quiz":
        return router.navigate("/read");
      case "maths":
        return router.navigate("/maths");
      case "gym":
        return router.navigate("/gym");
      case "call":
        return router.navigate("/call");
      case "todo": {
        // The list starts with the one due first.
        const next = data?.todos.find(({ doneOn }) => !doneOn);
        return router.navigate(next ? { pathname: "/todo/[id]", params: { id: next.id } } : "/todo/new");
      }
    }
  };
};

function Row({
  task,
  note,
  first,
  onPress,
}: {
  task: DailyTask;
  note: string;
  first: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { icon, currency } = LOOKS[task.id];
  const { soft, color } = COINS[currency];
  const done = isDone(task);
  const title = t(`daily.${task.id}`, { target: task.target });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${note}`}
      accessibilityState={{ disabled: done }}
      disabled={done}
      onPress={onPress}
      className={`min-h-[60px] flex-row items-center gap-3 py-2.5 active:opacity-70 ${first ? "" : "border-t border-line"}`}
    >
      <View className={`h-10 w-10 items-center justify-center rounded-2xl ${soft}`}>
        <Icon name={icon} color={color} />
      </View>
      <View className="flex-1">
        <Text className={`${done ? "text-ink-soft" : "text-ink"} ${TYPE.title}`}>{title}</Text>
        <Text className={`text-ink-soft ${TYPE.note}`} style={{ fontVariant: ["tabular-nums"] }}>
          {note}
        </Text>
      </View>
      {done ? (
        <View className="h-6 w-6 items-center justify-center rounded-full bg-good">
          <Icon name="check" size={14} color="card" strokeWidth={3} />
        </View>
      ) : (
        <Icon name="chevron-right" color="ink-soft" />
      )}
    </Pressable>
  );
}

function BonusPill({ bonus: { coins, currency, paid }, total }: { bonus: Daily["bonus"]; total: number }) {
  const { t } = useTranslation();
  const reward = useReward();
  const { soft, text } = COINS[currency];
  const values = { points: paid ? coins : reward(coins), coin: t(`coins.${currency}`) };
  return paid ? (
    <View
      accessible
      accessibilityLabel={t("common.earned", values)}
      className="shrink flex-row items-center gap-1.5 rounded-full border border-good bg-good-soft px-3 py-1.5"
    >
      <Icon name="check" size={16} color="good" />
      <Text className={`text-good ${TYPE.label}`}>{`+${values.points} ${values.coin}`}</Text>
    </View>
  ) : (
    <View className={`shrink rounded-full px-2.5 py-1 ${soft}`}>
      <Text className={`${text} ${TYPE.label}`}>{t("daily.bonus", { ...values, total })}</Text>
    </View>
  );
}

function Tasks({ daily }: { daily: Daily }) {
  const { t } = useTranslation();
  const { tasks, bonus } = daily;
  const { failed } = useDailyBonus(daily);
  const noteOf = useNote(daily);
  const start = useStart();
  const finished = tasks.filter(isDone).length;
  return (
    <>
      <SectionTitle title={t("daily.title")}>
        <BonusPill bonus={bonus} total={tasks.length} />
      </SectionTitle>
      <View
        accessible
        accessibilityLabel={t("common.stepOf", { step: finished, total: tasks.length })}
        className="mt-3 flex-row gap-1.5"
      >
        {tasks.map(({ id }, index) => (
          <View
            key={id}
            className={`h-1.5 flex-1 rounded-full ${index < finished ? "bg-mind" : "bg-sand"}`}
          />
        ))}
      </View>
      <View className="mt-1">
        {tasks.map((task, index) => (
          <Row
            key={task.id}
            task={task}
            note={noteOf(task)}
            first={index === 0}
            onPress={() => start(task.id)}
          />
        ))}
      </View>
      {failed ? <ErrorText>{t("daily.bonusFailed")}</ErrorText> : null}
      {finished === tasks.length ? (
        <Text className={`pt-2 text-center text-ink-soft ${TYPE.note}`}>
          {t("daily.midnight", { total: tasks.length })}
        </Text>
      ) : null}
    </>
  );
}

/** Three small tasks, new every day. They tick themselves off when they are done anywhere in the app. */
export function DailyTasks({ query }: { query: UseQueryResult<Daily> }) {
  const { t } = useTranslation();
  return (
    <Card>
      <QueryGate query={query}>
        {(daily) => (
          <>
            <Tasks daily={daily} />
            {query.isError ? <ErrorText>{messageOf(query.error, t)}</ErrorText> : null}
          </>
        )}
      </QueryGate>
    </Card>
  );
}
