import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { format, parseISO } from "date-fns";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, Text, TextInput, View } from "react-native";

import { CoinPill } from "@/coins";
import { TYPE, useGoBack } from "@/design";
import { useDictation } from "@/dictation";
import { messageOf } from "@/me";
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
          placeholder={speaking ? "Listening…" : placeholder}
          placeholderTextColorClassName="accent-ink-soft"
          accessibilityLabel={placeholder}
          className="max-h-32 min-h-11 flex-1 py-2.5 font-body text-[15px] leading-[22px] text-ink"
        />
        {speaking || words === "" ? null : (
          <RoundAction icon="arrow-up" label="Send to AI" busy={busy} onPress={() => onSend(words)} />
        )}
        {busy && words !== "" ? null : (
          <RoundAction
            icon={state === "listening" ? "square" : "mic"}
            label={state === "listening" ? "Stop talking" : "Speak"}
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
      {problem ? <ErrorText>{problem}</ErrorText> : null}
      {micDenied ? (
        <Button title="Open settings" kind="secondary" onPress={() => void Linking.openSettings()} />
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
          {dueText(due, today)} · late pays +{rewards.late}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change the due date"
          hitSlop={14}
          onPress={() => pickDue(due, todos, onDue)}
          className="active:opacity-70"
        >
          <Text className={`text-mind ${TYPE.label}`}>Change</Text>
        </Pressable>
      </View>
      {capped ? (
        <Text className={`text-ink-soft ${TYPE.note}`}>
          {`You've been paid for ${paid.limit} to-dos today, so finishing more today pays nothing.`}
        </Text>
      ) : null}
    </View>
  );
}

export default function NewTodoScreen() {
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
          New To-Do
        </Text>
      </View>
      {draft && todos ? <DraftCard draft={draft} due={due} todos={todos} onDue={setDue} /> : null}
      <Composer
        text={text}
        onText={setText}
        placeholder={draft ? "Ask AI to change it" : "What do you need to do?"}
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
      {problem ? <ErrorText>{messageOf(problem)}</ErrorText> : null}
      {draft && todos ? (
        <Button
          title={changing ? "Send your change first" : "Save To-Do"}
          busy={save.isPending}
          disabled={write.isPending || changing}
          onPress={() => {
            write.reset();
            save.mutate(
              { id: draft.id, due },
              { onSuccess: () => router.dismissTo({ pathname: "/tasks", params: { view: "todos" } }) },
            );
          }}
        />
      ) : null}
      {draft && !todos ? (
        <>
          <ErrorText>{"Your to-do is written, but it didn't load."}</ErrorText>
          <Button title="Try again" kind="secondary" busy={isFetching} onPress={() => void refetch()} />
        </>
      ) : null}
      {draft ? null : (
        <Text className={`text-center text-ink-soft ${TYPE.note}`}>
          {"Say it in any language. When it's done, a photo proves it."}
        </Text>
      )}
    </SheetScreen>
  );
}
