import { useMutation } from "@tanstack/react-query";
import { differenceInMinutes, format } from "date-fns";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { Page, TYPE, useGoBack } from "@/design";
import { messageOf } from "@/me";
import { useNow } from "@/time";
import { SNOOZE_MINUTES, canStillEarn, useTodos } from "@/todos";
import type { Todo } from "@/todos";
import { Button, COINS, ErrorText, Icon } from "@/ui";
import { timeText } from "@/when";

/** Later than this counts as late. */
const GRACE_MINUTES = 5;

const punctuality = (due: Date, now: Date) => {
  const late = differenceInMinutes(now, due);
  if (late > GRACE_MINUTES) {
    return "Late";
  }
  return late < 0 ? `Due ${timeText(due)}` : "On Time";
};

function Beacon({ time }: { time: string }) {
  const still = useReducedMotion();
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (!still) {
      pulse.set(withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true));
    }
  }, [pulse, still]);
  const ring = useAnimatedStyle(() => ({
    opacity: 0.9 - pulse.get() * 0.4,
    transform: [{ scale: 1 + pulse.get() * 0.06 }],
  }));
  return (
    <View className="h-[200px] w-[200px] items-center justify-center rounded-full border border-mind/20 bg-mind-soft">
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            inset: 12,
            borderRadius: 999,
            borderWidth: 2,
            borderColor: "rgba(217, 119, 6, 0.4)",
          },
          ring,
        ]}
      />
      <View
        className="h-36 w-36 items-center justify-center gap-1 rounded-full border-2 border-mind bg-card"
        style={{ boxShadow: "0 4px 6px rgba(17, 19, 24, 0.1)" }}
      >
        <Icon name="alarm-clock" size={30} color="#2F54EB" />
        <Text className="font-code text-[24px] leading-[30px] tracking-[-0.3px] text-ink">{time}</Text>
      </View>
    </View>
  );
}

function Ringing({ todo }: { todo: Todo }) {
  const router = useRouter();
  const goBack = useGoBack();
  const { todos, snooze } = useTodos();
  const now = new Date(useNow());
  const due = todo.dueAt === null ? undefined : new Date(todo.dueAt);
  const coin = COINS[todo.currency];
  const reward = canStillEarn(todos) ? todo.points : 0;
  const later = useMutation({ mutationFn: () => snooze(todo.id), onSuccess: goBack });

  return (
    <>
      <View className="items-center pt-3">
        <View className="flex-row items-center gap-1 rounded-full border border-[#D97706]/30 bg-strength-soft px-3 py-1">
          <Icon name="bell-ring" size={16} color="#D97706" />
          <Text className={`text-strength ${TYPE.label}`}>
            {todo.alert.mode === "alarm" ? "Priority Task Alert" : "Task Reminder"}
            {due ? ` · ${punctuality(due, now)}` : ""}
          </Text>
        </View>
      </View>

      <View
        className="items-center gap-4 rounded-[24px] border border-b-2 border-line bg-card px-4 py-6"
        style={{ boxShadow: "0 1px 2px rgba(17, 19, 24, 0.05)" }}
      >
        <Beacon time={format(due ?? now, "hh:mm a")} />
        <View className="items-center gap-2">
          <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
            {todo.title}
          </Text>
          <Text className="text-center font-code-soft text-[13px] leading-[18px] text-ink-soft">
            {[due && timeText(due), todo.alert.shield && "Focus Shield Ready"].filter(Boolean).join(" · ")}
          </Text>
          <View
            className={`rounded-full border px-3 py-1 ${coin.soft}`}
            style={{ borderColor: `${coin.color}40` }}
          >
            <Text className={`font-code text-[12px] leading-4 tracking-[0.2px] ${coin.text}`}>
              {reward > 0 ? `+${reward} ${coin.label} on completion` : "No coins for this one"}
            </Text>
          </View>
        </View>
      </View>

      <View className="gap-2">
        {later.isError ? <ErrorText>{messageOf(later.error)}</ErrorText> : null}
        <Button
          title={reward > 0 ? `Mark Complete & Claim +${reward} ${coin.label}` : "Mark Complete"}
          onPress={() => router.replace({ pathname: "/todos/[id]/proof", params: { id: todo.id } })}
        />
        {todo.alert.shield ? (
          <Button title="Open Focus Shield" kind="secondary" onPress={() => router.navigate("/blocked")} />
        ) : null}
        <Button
          title={`Snooze ${SNOOZE_MINUTES} min`}
          kind="quiet"
          busy={later.isPending}
          onPress={() => later.mutate()}
        />
      </View>
    </>
  );
}

export default function AlertRingScreen() {
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const todo = useTodos(({ todos }) => todos.find((item) => item.id === id));
  return (
    <Page padding={16}>
      <View className="flex-1 justify-between gap-5">
        {todo && todo.doneAt === null ? (
          <Ringing todo={todo} />
        ) : (
          <>
            <View className="flex-1 items-center justify-center gap-2">
              <Icon name="circle-check" size={48} color="#15803D" />
              <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headline}`}>
                {todo ? "Already done" : "This to-do is gone"}
              </Text>
              {todo ? <Text className={`text-center text-ink-soft ${TYPE.body}`}>{todo.title}</Text> : null}
            </View>
            <Button title="Close" onPress={goBack} />
          </>
        )}
      </View>
    </Page>
  );
}
