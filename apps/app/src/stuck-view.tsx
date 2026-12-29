import { formatISO } from "date-fns";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import { ask } from "@/ask";
import type { Pose } from "@/cat";
import { ActionRows, CatStage, ChoiceGrid } from "@/cat-stage";
import { pickTime } from "@/clock-time";
import { TYPE } from "@/design";
import { EASY_MINUTES, startTimer } from "@/easy-minutes";
import type { EasyTimer } from "@/easy-minutes";
import { EasyTimerStage } from "@/easy-timer";
import { messageOf } from "@/me";
import { minutesOf, nextTime } from "@/reminders";
import { useSettings } from "@/settings";
import { TodoReminder } from "@/todo-reminder";
import { useHint, useShrinkTodo } from "@/todos";
import type { StuckReason, Todo } from "@/todos";
import { Button, ErrorText, SmallButton } from "@/ui";

/** For the cat's words, the answers and everything around them. */
const ROOM = 640;
const REASONS = [
  { id: "tooBig", icon: "layers" },
  { id: "confusing", icon: "circle-question-mark" },
  { id: "noEnergy", icon: "moon" },
  { id: "forgot", icon: "bell-ring" },
] as const;
type Reason = (typeof REASONS)[number]["id"];

/** The other two need no AI, so they work without the internet. */
const ASKS_AI: Partial<Record<Reason, StuckReason>> = { tooBig: "too_big", confusing: "confusing" };

/** Without a reason they are still choosing one. */
export type Stuck = { reason?: Reason; timer?: EasyTimer };

const ASKING: Pose = { tilt: -4 };
const CALM: Pose = { smile: false, arm: "down", tilt: 4 };

const dayAt = (at: number) => formatISO(at, { representation: "date" });

/** One more reminder at a time they pick, today or tomorrow. */
function RemindLater({ id }: { id: string }) {
  const { t } = useTranslation();
  const saved = useSettings((settings) => settings.todoNudges[id]);
  const setTodoNudge = useSettings((settings) => settings.setTodoNudge);
  const [openedAt] = useState(Date.now);
  const pick = (minutes: number) => setTodoNudge(id, nextTime(Date.now(), minutes));
  if (saved === undefined || saved <= openedAt) {
    return (
      <ActionRows
        actions={[
          {
            id: "remind",
            icon: "bell",
            soft: "bg-strength-soft",
            title: t("pause.remindLater"),
            note: t("pause.noRush"),
            onPress: () => pickTime((minutesOf(new Date()) + 60) % (24 * 60), pick),
          },
        ]}
      />
    );
  }
  return (
    <View className="px-4 py-2">
      <TodoReminder
        due={dayAt(saved)}
        minutes={minutesOf(new Date(saved))}
        label={t(dayAt(saved) === dayAt(openedAt) ? "pause.remindToday" : "pause.remindTomorrow")}
        isNew
        onPick={pick}
      />
    </View>
  );
}

/** Finds out what is in the way of a to-do, and offers a few easy minutes. Nothing here pays or costs coins. */
export function StuckView({
  todo,
  stuck: { reason, timer },
  onChange,
  onPhoto,
}: {
  todo: Todo;
  stuck: Stuck;
  onChange: (stuck: Stuck) => void;
  onPhoto: () => void;
}) {
  const { t } = useTranslation();
  const aiReason = reason && ASKS_AI[reason];
  const { data: hint, error, isFetching, refetch } = useHint(todo.id, aiReason);
  const shrink = useShrinkTodo(todo.id);
  const minutes = hint?.minutes ?? EASY_MINUTES;

  const words = () => {
    if (!reason) {
      return t("pause.why");
    }
    if (!aiReason) {
      return t(reason === "forgot" ? "pause.forgotSay" : "pause.noEnergySay", { minutes });
    }
    if (hint) {
      return t(shrink.isSuccess ? "pause.smallerSay" : "pause.noRush");
    }
    return isFetching ? t("pause.thinking") : t("pause.noEnergySay", { minutes });
  };

  const answer = () => {
    if (!aiReason) {
      return <RemindLater id={todo.id} />;
    }
    if (!hint) {
      return (
        <View className="min-h-[96px] items-center justify-center gap-3 p-4">
          {error && !isFetching ? (
            <>
              <ErrorText>{messageOf(error, t)}</ErrorText>
              <SmallButton title={t("common.tryAgain")} outline onPress={() => void refetch()} />
            </>
          ) : (
            <ActivityIndicator colorClassName="accent-ink" />
          )}
        </View>
      );
    }
    return (
      <>
        <View accessibilityLiveRegion="polite" className="gap-1 p-4">
          <Text className={`text-ink ${TYPE.title}`}>{hint.step}</Text>
          <Text className={`text-ink-soft ${TYPE.note}`}>{hint.note}</Text>
        </View>
        {hint.canShrink && hint.step !== todo.proof ? (
          <View className="border-t border-line">
            <ActionRows
              busy={shrink.isPending}
              actions={[
                {
                  id: "shrink",
                  icon: "photo",
                  soft: "bg-sand",
                  title: t("pause.smaller"),
                  note: t("pause.smallerNote"),
                  onPress: () =>
                    ask({
                      title: t("pause.smaller"),
                      text: hint.step,
                      stay: t("pause.smaller"),
                      onStay: () => shrink.mutate(),
                      go: t("common.cancel"),
                      onGo: () => undefined,
                    }),
                },
              ]}
            />
          </View>
        ) : null}
        {shrink.error ? (
          <View className="px-4 pb-3">
            <ErrorText>{messageOf(shrink.error, t)}</ErrorText>
          </View>
        ) : null}
      </>
    );
  };

  return (
    <>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 20 }}>
        {timer ? (
          <EasyTimerStage
            timer={timer}
            room={ROOM}
            going={t("pause.goingSay")}
            over={t("pause.startedSay")}
            step={hint?.step}
            onStop={() => onChange(reason ? { reason } : {})}
          />
        ) : (
          <CatStage
            words={words()}
            pose={reason ? CALM : ASKING}
            room={ROOM}
            view={reason ? `${reason} ${hint ? "ready" : "waiting"}` : "why"}
          >
            {reason ? (
              answer()
            ) : (
              <ChoiceGrid
                choices={REASONS.map((item) => ({ ...item, title: t(`pause.${item.id}`) }))}
                onPick={(picked) => onChange({ reason: picked })}
              />
            )}
          </CatStage>
        )}
      </ScrollView>
      <View className="gap-1 px-5 pb-4 pt-2">
        {timer ? (
          <Button title={t("pause.photoNow")} icon="camera" onPress={onPhoto} />
        ) : (
          <>
            {reason ? (
              <Button
                title={t("pause.start", { minutes })}
                onPress={() => onChange({ reason, timer: startTimer(minutes) })}
              />
            ) : null}
            <Button
              title={t("todos.takePhoto")}
              icon="camera"
              kind={reason ? "quiet" : "secondary"}
              onPress={onPhoto}
            />
          </>
        )}
      </View>
    </>
  );
}
