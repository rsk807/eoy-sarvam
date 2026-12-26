import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { format, parseISO } from "date-fns";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Linking, Pressable, Text, TextInput, View } from "react-native";

import { CoinPill } from "@/coins";
import { TYPE, useGoBack } from "@/design";
import { useDictation } from "@/dictation";
import { messageOf } from "@/me";
import { useLanguage } from "@/settings";
import { SheetScreen } from "@/sheet";
import { dueText, useSaveTodo, useTodos, useWriteTodo } from "@/todos";
import type { Draft, Todos } from "@/todos";
import { Button, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";

/** The longest text the server takes. */
const MAX_LENGTH = 500;

function RoundAction({
  icon,
  label,
  busy = false,
  light = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  busy?: boolean;
  light?: boolean;
  onPress: () => void;
}) {
  const color = light ? "ink" : "on-ink";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      hitSlop={4}
      onPress={onPress}
      className={`h-11 w-11 items-center justify-center rounded-full active:opacity-80 ${light ? "bg-sand" : "bg-ink"}`}
    >
      {busy ? (
        <ActivityIndicator colorClassName={light ? "accent-ink" : "accent-on-ink"} />
      ) : (
        <Icon name={icon} color={color} />
      )}
    </Pressable>
  );
}

/** Typed or spoken words for the AI. Speech is sent on as soon as it ends, and typing with the arrow. */
function Composer({
  text,
  placeholder,
  busy,
  onText,
  onSend,
}: {
  text: string;
  placeholder: string;
  busy: boolean;
  onText: (text: string) => void;
  onSend: (words: string) => void;
}) {
  const { t } = useTranslation();
  const { state, problem, micDenied, start, stop } = useDictation({
    onText: (spoken) => onText(spoken.slice(0, MAX_LENGTH)),
    onDone: (spoken) => onSend(spoken.slice(0, MAX_LENGTH)),
  });
  const speaking = state !== "idle";
  const words = text.trim();
  return (
    <View className="gap-2">
      <View
        className={`flex-row items-end gap-2 rounded-[24px] border-2 bg-canvas p-1.5 pl-4 ${speaking ? "border-mind" : "border-line"}`}
      >
        <TextInput
          value={text}
          onChangeText={onText}
          editable={!speaking && !busy}
          multiline
          maxLength={MAX_LENGTH}
          placeholder={speaking ? t("todos.listening") : placeholder}
          placeholderTextColorClassName="accent-ink-soft"
          accessibilityLabel={placeholder}
          className="max-h-32 min-h-11 flex-1 py-2.5 font-body text-[15px] leading-[22px] text-ink"
        />
        {speaking || words === "" ? null : (
          <RoundAction icon="arrow-up" label={t("todos.send")} busy={busy} onPress={() => onSend(words)} />
        )}
        {busy && words !== "" ? null : (
          <RoundAction
            icon={state === "listening" ? "square" : "mic"}
            label={t(state === "listening" ? "todos.stopTalking" : "todos.speak")}
            busy={state === "finishing" || busy}
            light={!speaking && words !== ""}
            onPress={() => {
              if (state === "listening") {
                stop();
              } else {
                void start(words);
              }
            }}
          />
        )}
      </View>
      {problem ? <ErrorText>{t(`dictation.${problem}`)}</ErrorText> : null}
      {micDenied ? (
        <Button
          title={t("common.openSettings")}
          kind="secondary"
          onPress={() => void Linking.openSettings()}
        />
      ) : null}
    </View>
  );
}

const pickDue = (due: string, { today, lastDue }: Todos, onPick: (due: string) => void) =>
  DateTimePickerAndroid.open({
    mode: "date",
    value: parseISO(due),
    minimumDate: parseISO(today),
    maximumDate: parseISO(lastDue),
    onValueChange: (_event, date) => onPick(format(date, "yyyy-MM-dd")),
  });

function DraftCard({
  draft: { title, proof, currency },
  due,
  todos,
  onDue,
}: {
  draft: Draft;
  due: string;
  todos: Todos;
  onDue: (due: string) => void;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const { rewards, paid, today } = todos;
  const capped = paid.used >= paid.limit;
  return (
    <View accessibilityLiveRegion="polite" className="gap-3 rounded-[20px] border border-line bg-canvas p-4">
      <View className="flex-row items-start justify-between gap-2">
        <Text className={`flex-1 text-ink ${TYPE.title}`}>{title}</Text>
        <CoinPill currency={currency} points={rewards.onTime} />
      </View>
      <Text className={`text-ink-soft ${TYPE.body}`}>{proof}</Text>
      <View className="flex-row items-center justify-between gap-3 border-t border-line pt-3">
        <Text className={`flex-1 text-ink-soft ${TYPE.note}`}>
          {t("todos.latePays", { due: dueText(due, today, t, language), points: rewards.late })}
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
  const save = useSaveTodo();
  const [draft, setDraft] = useState<Draft>();
  const [due, setDue] = useState("");
  const [text, setText] = useState("");
  const problem = write.error ?? save.error;
  const changing = !write.isPending && text.trim() !== "";
  return (
    <SheetScreen swipeToClose onClose={close}>
      <View className="flex-row items-center gap-2">
        <View className="h-9 w-9 items-center justify-center rounded-2xl bg-mind-soft">
          <Icon name="sparkles" color="mind" />
        </View>
        <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
          {t("todos.new")}
        </Text>
      </View>
      {draft && todos ? <DraftCard draft={draft} due={due} todos={todos} onDue={setDue} /> : null}
      <Composer
        text={text}
        onText={setText}
        placeholder={t(draft ? "todos.askChange" : "todos.ask")}
        busy={write.isPending}
        onSend={(words) => {
          save.reset();
          write.mutate(
            { words, draftId: draft?.id },
            {
              onSuccess: (written) => {
                // A date they picked stays, unless the AI was asked for another one.
                setDue((picked) => (draft && written.due === draft.due ? picked : written.due));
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
            save.mutate({ id: draft.id, due }, { onSuccess: () => router.dismissTo("/tasks") });
          }}
        />
      ) : null}
      {draft && !todos ? (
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
        <Text className={`text-center text-ink-soft ${TYPE.note}`}>{t("todos.anyLanguage")}</Text>
      )}
    </SheetScreen>
  );
}
