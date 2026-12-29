import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { useBackTo } from "@/back";
import { useBlockedApp } from "@/blocked-app";
import { isBedtime, useBreathing } from "@/breath";
import type { Pose } from "@/cat";
import { ActionRows, CatStage, ChoiceGrid } from "@/cat-stage";
import type { Action } from "@/cat-stage";
import { isCheckInDue, triesThatDay } from "@/check-in";
import { TYPE } from "@/design";
import { EASY_MINUTES, startTimer } from "@/easy-minutes";
import type { EasyTimer } from "@/easy-minutes";
import { EasyTimerStage } from "@/easy-timer";
import { nthText } from "@/i18n/format";
import { useMe } from "@/me";
import { RollingNumber } from "@/motion";
import { ScenePage } from "@/scene";
import { useLanguage, useSettings } from "@/settings";
import { useAnyChapter, useSuggestion } from "@/suggestion";
import { useTodos } from "@/todos";
import { useTries } from "@/tries";
import { Button } from "@/ui";
import { useGlassWait } from "@/water";

/** For the cat's words, the answers and everything around them. */
const ROOM = 550;
const ANSWERS = [
  { id: "bored", icon: "hourglass" },
  { id: "stressed", icon: "compass" },
  { id: "tired", icon: "moon" },
  { id: "habit", icon: "zap" },
] as const;
type Answer = (typeof ANSWERS)[number]["id"];

const POSES: Record<Answer | "ask" | "better" | "late", Pose> = {
  ask: { tilt: -4 },
  bored: { holds: "book", tilt: 4 },
  stressed: { smile: false, arm: "down", tilt: 4 },
  better: { eyes: "happy" },
  tired: { smile: false, arm: "down", tilt: 6 },
  late: { eyes: "asleep", smile: false, arm: "down", tilt: 8 },
  habit: { eyes: "happy", arm: "wave" },
};

type Asked = {
  /** The try that the answer is about. A new one starts over. */
  tryAt: number;
  answer: Answer | undefined;
  /** They took one more breath. */
  rested: boolean;
  timer: EasyTimer | undefined;
};

/** The question for the newest try. Undefined when there is none to ask. */
export const useCheckIn = () => {
  const tries = useTries((state) => state.tries);
  const lastCheckInAt = useSettings((settings) => settings.lastCheckInAt);
  const setLastCheckInAt = useSettings((settings) => settings.setLastCheckInAt);
  const catchTry = useSettings((settings) => settings.catchTry);
  const [asked, setAsked] = useState<Asked>();
  const tryAt = tries.at(-1)?.at;
  const current = asked?.tryAt === tryAt ? asked : undefined;
  if (tryAt === undefined || !(current || isCheckInDue(tries, lastCheckInAt))) {
    return undefined;
  }
  const state = current ?? { tryAt, answer: undefined, rested: false, timer: undefined };
  return {
    ...state,
    nth: triesThatDay(tries),
    pick: (answer: Answer) => {
      setLastCheckInAt(Date.now());
      if (answer === "habit") {
        catchTry(tryAt);
      }
      setAsked({ ...state, answer });
    },
    back: () => setAsked({ ...state, answer: undefined, rested: false }),
    skip: () => {
      setLastCheckInAt(Date.now());
      setAsked(undefined);
    },
    breathe: () => {
      setAsked({ ...state, rested: true });
      useBreathing.getState().begin(false);
    },
    rest: () => setAsked({ ...state, timer: startTimer(EASY_MINUTES) }),
    stopResting: () => setAsked({ ...state, timer: undefined }),
  };
};
type CheckIn = NonNullable<ReturnType<typeof useCheckIn>>;

/** Everything but "just habit" leads to something that ends. What needs the internet is left out without it. */
const useActions = ({ rested, breathe, rest }: CheckIn, canBreathe: boolean) => {
  const { t } = useTranslation();
  const router = useRouter();
  const suggestion = useSuggestion();
  const anyChapter = useAnyChapter();
  const { data: me } = useMe();
  const { data: list } = useTodos();
  const family = useSettings((settings) => settings.family);
  const wait = useGlassWait();
  const book = suggestion ?? anyChapter;
  // The list starts with the one due first.
  const todo = list?.todos.find(({ doneOn, due }) => !doneOn && due <= list.today);
  const canDrink = me !== undefined && !wait && me.water.glasses < me.water.cap;

  return (answer: Exclude<Answer, "habit">): Array<Action> => {
    switch (answer) {
      case "bored":
        return [
          {
            id: "read",
            icon: "book",
            soft: "bg-mind-soft",
            title: book.title,
            note: book.note,
            onPress: book.onPress,
          },
          {
            id: "maths",
            icon: "maths",
            soft: "bg-mind-soft",
            title: t("maths.title"),
            note: t("pause.mathsNote"),
            onPress: () => router.navigate("/maths"),
          },
        ];
      case "stressed":
        return [
          ...(canBreathe && !rested
            ? [
                {
                  id: "breathe",
                  icon: "wind" as const,
                  soft: "bg-health-soft",
                  title: t("pause.breathe"),
                  note: t("pause.breatheNote"),
                  onPress: breathe,
                },
              ]
            : []),
          {
            id: "todo",
            icon: "todo",
            soft: "bg-mind-soft",
            title: t("pause.smallStep"),
            note: todo?.title ?? t("pause.seeTodos"),
            onPress: () =>
              router.navigate(
                todo ? { pathname: "/todo/[id]", params: { id: todo.id, stuck: "1" } } : "/tasks",
              ),
          },
          ...(family.length > 0
            ? [
                {
                  id: "call",
                  icon: "call" as const,
                  soft: "bg-charisma-soft",
                  title: t("quickAdd.family"),
                  note: t("pause.familyNote"),
                  onPress: () => router.navigate("/call"),
                },
              ]
            : []),
        ];
      case "tired":
        return [
          {
            id: "rest",
            icon: "timer",
            soft: "bg-strength-soft",
            title: t("pause.rest", { minutes: EASY_MINUTES }),
            note: t("pause.restNote"),
            onPress: rest,
          },
          {
            id: "listen",
            icon: "book",
            soft: "bg-mind-soft",
            title: t("pause.listen"),
            note: book.title,
            onPress: book.onPress,
          },
          ...(canDrink
            ? [
                {
                  id: "water",
                  icon: "water" as const,
                  soft: "bg-health-soft",
                  title: t("quickAdd.water"),
                  note: t("pause.waterNote"),
                  onPress: () => router.navigate("/water"),
                },
              ]
            : []),
        ];
    }
  };
};

/** Stays as it was when it opened, so nothing moves under a thumb. */
function Actions({ actions }: { actions: Array<Action> }) {
  const [first] = useState(actions);
  return <ActionRows actions={first} />;
}

function CaughtCard() {
  const { t } = useTranslation();
  const count = useSettings((settings) => settings.caught?.count) ?? 1;
  return (
    <View className="items-center gap-1 px-5 py-5">
      <RollingNumber value={count} size={44} className="font-code text-ink" rollIn />
      <Text className={`text-center text-ink-soft ${TYPE.body}`}>{t("pause.caught", { count })}</Text>
    </View>
  );
}

function Stage({ checkIn, canBreathe }: { checkIn: CheckIn; canBreathe: boolean }) {
  const { t } = useTranslation();
  const { answer, rested, timer, pick, stopResting } = checkIn;
  const actionsFor = useActions(checkIn, canBreathe);
  const bedtimeMode = useSettings((settings) => settings.bedtimeMode);
  const [night] = useState(() => isBedtime(new Date()));

  if (timer) {
    return (
      <EasyTimerStage
        timer={timer}
        room={ROOM}
        going={t("pause.restSay")}
        over={t("pause.restedSay", { minutes: timer.minutes })}
        onStop={stopResting}
      />
    );
  }
  const mood =
    answer === "tired" && night && bedtimeMode
      ? "late"
      : answer === "stressed" && rested
        ? "better"
        : (answer ?? "ask");
  return (
    <CatStage
      words={t(mood === "ask" ? "pause.ask" : `pause.${mood}Say`)}
      pose={POSES[mood]}
      hops={answer === "habit" ? 1 : 0}
      room={ROOM}
      view={answer ?? "ask"}
    >
      {answer === undefined ? (
        <ChoiceGrid
          choices={ANSWERS.map((item) => ({ ...item, title: t(`pause.${item.id}`) }))}
          onPick={pick}
        />
      ) : answer === "habit" ? (
        <CaughtCard />
      ) : (
        <Actions actions={actionsFor(answer)} />
      )}
    </CatStage>
  );
}

/** Asks what is behind another try. It works without the internet, and one tap skips it. */
export function CheckInView({
  checkIn,
  canBreathe,
  onLeave,
}: {
  checkIn: CheckIn;
  /** Not for a screen reader, which has nothing to say meanwhile. */
  canBreathe: boolean;
  onLeave: () => void;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const { pausedText } = useBlockedApp();
  const { data: me } = useMe();
  const { answer, timer, nth, back, skip, stopResting } = checkIn;
  useBackTo(timer ? stopResting : answer ? back : undefined);
  const isHabit = answer === "habit";
  return (
    <ScenePage
      header={
        <View className="self-center rounded-full bg-card px-3 py-1.5">
          <Text maxFontSizeMultiplier={1.4} className={`text-center text-ink ${TYPE.note}`}>
            {`${me?.agent.working ? t("common.agentWorking") : pausedText} · ${t("pause.nth", { nth: nthText(nth, language) })}`}
          </Text>
        </View>
      }
      footer={null}
      pinned={
        <View className="gap-1">
          <Button title={t("pause.toChai")} kind="quiet" onPress={skip} />
          <Button
            title={t(isHabit ? "pause.closeUp" : "blocking.backToWork")}
            kind={isHabit ? "primary" : "secondary"}
            onPress={onLeave}
          />
        </View>
      }
    >
      <Stage checkIn={checkIn} canBreathe={canBreathe} />
    </ScenePage>
  );
}
