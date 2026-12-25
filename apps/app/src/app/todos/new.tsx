import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";

import { TYPE, useGoBack } from "@/design";
import { messageOf } from "@/me";
import { evaluateTodo } from "@/mock/ai";
import type { Evaluation } from "@/mock/ai";
import { SheetScreen } from "@/sheet";
import { useNow } from "@/time";
import { DEFAULT_ALERT, useTodoDraft, useTodos } from "@/todos";
import type { TodoDraft } from "@/todos";
import { Button, COINS, ErrorText, Icon } from "@/ui";
import { useVoice } from "@/voice";
import { VoiceButton } from "@/voice-button";
import { dayText, timeText } from "@/when";

const SUGGESTIONS = ["Debug auth bug", "30m stretch", "Call Grandmother"];
const EFFORTS = { rejected: "No coins", quick: "Quick", standard: "Standard", deep: "Deep" };
const TYPING_PAUSE_MS = 500;

/** The text once the user has stopped typing. */
const useSettled = (text: string) => {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
};

function Verdict({ evaluation }: { evaluation: Evaluation }) {
  const { currency, points, effort, rationale, rephraseTip } = evaluation;
  if (effort === "rejected") {
    return (
      <View className="gap-1 rounded-[20px] border border-strength/25 bg-strength-soft px-3 py-2">
        <View className="flex-row items-center gap-1">
          <Icon name="circle-alert" size={16} color="#B45309" />
          <Text className={`text-strength ${TYPE.label}`}>{rationale} · No coins yet</Text>
        </View>
        {rephraseTip ? <Text className={`text-ink ${TYPE.note}`}>{rephraseTip}</Text> : null}
      </View>
    );
  }
  const coin = COINS[currency];
  return (
    <View
      className={`flex-row items-center justify-between gap-2 rounded-[20px] border px-3 py-2 ${coin.soft}`}
      style={{ borderColor: `${coin.color}40` }}
    >
      <View className="flex-row items-center gap-1">
        <Icon name="sparkles" size={16} color={coin.color} />
        <Text className={`font-code text-[12px] leading-[18px] ${coin.text}`}>
          +{points} {coin.label} · {EFFORTS[effort]}
        </Text>
      </View>
      <Text numberOfLines={1} className="shrink font-body text-[12px] leading-[18px] text-ink">
        {rationale}
      </Text>
    </View>
  );
}

function ScheduleRow({ draft, onPress }: { draft: TodoDraft; onPress: () => void }) {
  const now = new Date(useNow());
  const due = draft.dueAt === null ? null : new Date(draft.dueAt);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[50px] flex-row items-center justify-between gap-2 rounded-[20px] border border-line bg-canvas px-3 py-2 active:opacity-70"
    >
      <View className="flex-1 flex-row items-center gap-2">
        <View className="h-8 w-8 items-center justify-center rounded-2xl bg-strength-soft">
          <Icon name="bell-ring" size={17} color="#D97706" />
        </View>
        <Text className="flex-1 font-code text-[12px] leading-[18px] text-ink">
          {due
            ? `${dayText(due, now)} · ${timeText(due)} · ${draft.alert.mode === "alarm" ? "Alarm" : "Reminder"}`
            : "No reminder yet"}
        </Text>
      </View>
      <View className="rounded-full border border-line bg-card px-2 py-1">
        <Text className={`text-mind ${TYPE.label}`}>{due ? "Edit" : "Add"}</Text>
      </View>
    </Pressable>
  );
}

export default function NewTodoScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const add = useTodos((state) => state.add);
  const { draft: scheduled, set: setDraft } = useTodoDraft();
  const [text, setText] = useState("");
  /** The text that the saved schedule was chosen for. */
  const [scheduledText, setScheduledText] = useState<string>();
  const voice = useVoice("task", setText);
  const settled = useSettled(text).trim();
  const evaluation = useQuery({
    queryKey: ["evaluate-todo", settled],
    queryFn: () => evaluateTodo(settled),
    enabled: settled !== "",
    staleTime: Infinity,
    gcTime: 0,
  });

  useEffect(() => () => setDraft(undefined), [setDraft]);

  const save = useMutation({
    mutationFn: add,
    onSuccess: () => router.dismissTo("/tasks?board=todos"),
  });

  const typing = text.trim() !== settled;
  const checked = typing || settled === "" ? undefined : evaluation.data;
  // A time in newer words wins over a schedule that was chosen for older ones.
  const keepsSchedule = scheduled && (scheduledText === settled || !checked?.suggestedDue);
  const draft: TodoDraft | undefined = checked && {
    title: checked.title,
    currency: checked.currency,
    points: checked.points,
    rationale: checked.rationale,
    dueAt: keepsSchedule ? scheduled.dueAt : checked.suggestedDue,
    alert: scheduled?.alert ?? DEFAULT_ALERT,
  };

  const editSchedule = (current: TodoDraft) => {
    setDraft(current);
    setScheduledText(settled);
    router.navigate("/todos/schedule");
  };

  return (
    <SheetScreen scrim="bg-ink/45" onClose={goBack}>
      <View className="gap-3">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <View className="h-9 w-9 items-center justify-center rounded-2xl bg-mind-soft">
              <Icon name="sparkles" color="#2F54EB" />
            </View>
            <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
              New AI To-Do
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            hitSlop={11}
            onPress={goBack}
            className="rounded-full border border-line bg-sand px-3 py-1 active:opacity-70"
          >
            <Text className={`text-ink ${TYPE.label}`}>Close</Text>
          </Pressable>
        </View>

        <View className="gap-2">
          <View className="flex-row items-center gap-1 rounded-[20px] border border-line bg-canvas px-2 py-1">
            <TextInput
              value={text}
              onChangeText={setText}
              editable={!save.isError}
              accessibilityLabel="Task description"
              placeholder="What will you finish, and when?"
              placeholderTextColor="#5A6070"
              maxLength={120}
              className="h-10 flex-1 px-1 py-0 font-note text-[13px] text-ink"
            />
            <VoiceButton label="Speak task" size={36} voice={voice} />
          </View>
          {voice.error ? <ErrorText>{messageOf(voice.error)}</ErrorText> : null}
          <View className="flex-row flex-wrap items-center gap-1">
            {SUGGESTIONS.map((suggestion) => (
              <Pressable
                key={suggestion}
                accessibilityRole="button"
                hitSlop={{ top: 10, bottom: 10 }}
                onPress={() => setText(suggestion)}
                className="rounded-full border border-line bg-sand px-2 py-1 active:opacity-70"
              >
                <Text className={`text-ink ${TYPE.note}`}>{suggestion}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {draft && checked ? (
          <>
            <Verdict evaluation={checked} />
            <ScheduleRow draft={draft} onPress={() => editSchedule(draft)} />
          </>
        ) : evaluation.isError && !typing ? (
          <View className="gap-2">
            <ErrorText>{"The check didn't work, so this has no coins yet."}</ErrorText>
            <Button title="Check again" kind="secondary" onPress={() => void evaluation.refetch()} />
          </View>
        ) : text.trim() ? (
          <View
            accessibilityLiveRegion="polite"
            className="flex-row items-center gap-2 rounded-[20px] border border-mind/25 bg-mind-soft px-3 py-2"
          >
            <ActivityIndicator size="small" color="#2F54EB" />
            <Text className={`text-mind ${TYPE.label}`}>Working out the coins</Text>
          </View>
        ) : null}

        {/* The to-do itself is already saved when only the reminder fails, so it must not be added again. */}
        {save.isError ? (
          <>
            <ErrorText>{`Your to-do is saved, but without a reminder. ${messageOf(save.error)}`}</ErrorText>
            <Button title="Go to my to-dos" onPress={() => router.dismissTo("/tasks?board=todos")} />
          </>
        ) : (
          <Button
            title={checked?.effort === "rejected" ? "Save without coins" : "Save To-Do"}
            disabled={!draft}
            busy={save.isPending}
            onPress={() => draft && save.mutate(draft)}
          />
        )}
      </View>
    </SheetScreen>
  );
}
