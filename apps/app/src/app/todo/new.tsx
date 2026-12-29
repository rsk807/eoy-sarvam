import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { CoinPill } from "@/coins";
import { Composer } from "@/composer";
import { TYPE, useGoBack } from "@/design";
import { DocumentButton, FoundTodos, ReadingCat, pickDocument } from "@/document-todos";
import { messageOf, useReward } from "@/me";
import { TODOS_AT, clockOf, minutesFrom, newTodoTime } from "@/reminders";
import { useLanguage, useSettings } from "@/settings";
import { SheetScreen } from "@/sheet";
import { TodoReminder } from "@/todo-reminder";
import { dueText, pickDue, useReadDocument, useSaveTodos, useTodos, useWriteTodo } from "@/todos";
import type { Draft, Todos } from "@/todos";
import { Button, ErrorText, Icon } from "@/ui";

function DraftCard({
  draft: { title, proof, currency },
  due,
  todos,
  remindAt,
  onDue,
  onRemindAt,
}: {
  draft: Draft;
  due: string;
  todos: Todos;
  remindAt: number;
  onDue: (due: string) => void;
  onRemindAt: (minutes: number) => void;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const reward = useReward();
  const { rewards, paid, today } = todos;
  const capped = paid.used >= paid.limit;
  return (
    <View accessibilityLiveRegion="polite" className="gap-3 rounded-[20px] border border-line bg-canvas p-4">
      <View className="flex-row items-start justify-between gap-2">
        <Text className={`flex-1 text-ink ${TYPE.title}`}>{title}</Text>
        <CoinPill currency={currency} points={reward(rewards.onTime)} />
      </View>
      <Text className={`text-ink-soft ${TYPE.body}`}>{proof}</Text>
      <View className="flex-row items-center justify-between gap-3 border-t border-line pt-3">
        <Text className={`flex-1 text-ink-soft ${TYPE.note}`}>
          {t("todos.latePays", { due: dueText(due, today, t, language), points: reward(rewards.late) })}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("todos.changeDate")}
          hitSlop={14}
          onPress={() => pickDue(due, todos, onDue)}
          className="active:opacity-70"
        >
          <Text className={`text-mind ${TYPE.label}`}>{t("common.change")}</Text>
        </Pressable>
      </View>
      <TodoReminder isNew due={due} minutes={remindAt} onPick={onRemindAt} />
      {capped ? (
        <Text className={`text-ink-soft ${TYPE.note}`}>{t("todos.capped", { count: paid.limit })}</Text>
      ) : null}
    </View>
  );
}

export default function NewTodoScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const close = useGoBack();
  const { data: todos, isFetching, refetch } = useTodos();
  const write = useWriteTodo();
  const save = useSaveTodos();
  const read = useReadDocument();
  const pick = useMutation({ mutationFn: pickDocument });
  const [draft, setDraft] = useState<Draft>();
  const [due, setDue] = useState("");
  /** The time they said or picked. */
  const [picked, setPicked] = useState<number>();
  const [openedAt] = useState(Date.now);
  const { quietHours, setTodoTime } = useSettings();
  const remindAt = picked ?? newTodoTime(due, openedAt, quietHours);
  const [text, setText] = useState("");
  const problem = write.error ?? save.error ?? pick.error ?? read.error;
  const changing = !write.isPending && text.trim() !== "";
  if (read.isPending) {
    return (
      <SheetScreen swipeToClose onClose={close}>
        <ReadingCat />
      </SheetScreen>
    );
  }
  if (read.data && todos) {
    return (
      <SheetScreen onClose={close}>
        <FoundTodos found={read.data} todos={todos} onSaved={() => router.dismissTo("/tasks")} />
      </SheetScreen>
    );
  }
  return (
    <SheetScreen swipeToClose onClose={close}>
      <View className="flex-row items-center gap-2">
        <View className="h-9 w-9 items-center justify-center rounded-2xl bg-mind-soft">
          <Icon name="todo" />
        </View>
        <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
          {t("todos.new")}
        </Text>
      </View>
      {draft && todos ? (
        <DraftCard
          draft={draft}
          due={due}
          todos={todos}
          remindAt={remindAt}
          onDue={setDue}
          onRemindAt={setPicked}
        />
      ) : null}
      <Composer
        text={text}
        onText={setText}
        placeholder={t(draft ? "todos.askChange" : "todos.ask")}
        busy={write.isPending}
        onSend={(words) => {
          save.reset();
          read.reset();
          write.mutate(
            { words, draftId: draft?.id, time: clockOf(remindAt) },
            {
              onSuccess: (written) => {
                // A date they picked stays, unless the AI was asked for another one.
                setDue((chosen) => (draft && written.due === draft.due ? chosen : written.due));
                if (written.time) {
                  setPicked(minutesFrom(written.time));
                }
                setDraft(written);
                setText("");
              },
            },
          );
        }}
      />
      {problem ? <ErrorText>{messageOf(problem, t)}</ErrorText> : null}
      {draft && todos ? (
        <Button
          title={t(changing ? "todos.sendFirst" : "todos.save")}
          busy={save.isPending}
          disabled={write.isPending || changing}
          onPress={() => {
            write.reset();
            save.mutate([{ id: draft.id, due }], {
              onSuccess: () => {
                if (remindAt !== TODOS_AT) {
                  setTodoTime(draft.id, remindAt);
                }
                router.dismissTo("/tasks");
              },
            });
          }}
        />
      ) : null}
      {(draft ?? read.data) && !todos ? (
        <>
          <ErrorText>{t("todos.notLoaded")}</ErrorText>
          <Button
            title={t("common.tryAgain")}
            kind="secondary"
            busy={isFetching}
            onPress={() => void refetch()}
          />
        </>
      ) : null}
      {draft ? null : (
        <DocumentButton
          disabled={write.isPending || pick.isPending}
          onPress={() => {
            write.reset();
            read.reset();
            pick.mutate(undefined, { onSuccess: (file) => (file ? read.mutate(file) : undefined) });
          }}
        />
      )}
      {draft ? null : (
        <Text className={`text-center text-ink-soft ${TYPE.note}`}>{t("todos.anyLanguage")}</Text>
      )}
    </SheetScreen>
  );
}
