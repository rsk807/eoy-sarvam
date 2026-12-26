import { randomUUID } from "expo-crypto";
import { ImpactFeedbackStyle, NotificationFeedbackType, impactAsync, notificationAsync } from "expo-haptics";
import { Redirect, useLocalSearchParams, usePreventRemove, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AccessibilityInfo, ActivityIndicator, Alert, ScrollView, Text, View } from "react-native";

import { RoundButton, TYPE, useGoBack } from "@/design";
import { isLevel, limitText, spoken, timeText, useFinishRound, useStartRound } from "@/maths";
import type { Level, Round, RoundResult } from "@/maths";
import { FriendlyError, messageOf } from "@/me";
import { Pop, Rise } from "@/motion";
import { NumberPad } from "@/number-pad";
import { QuietPill } from "@/rounds-pill";
import { Button, COINS, ErrorText, Icon, SafeArea } from "@/ui";

/** Reads the clock itself, so that only this text is drawn again ten times a second. */
function Timer({ startsAt, addedMs }: { startsAt: number; addedMs: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, []);
  const text = timeText(now - startsAt + addedMs);
  return (
    <Text className="font-code text-[20px] leading-[26px] text-ink">
      {text.includes(":") ? text : `0:${text.padStart(4, "0")}`}
    </Text>
  );
}

function Countdown({ seconds, onDone }: { seconds: number; onDone: () => void }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(String(left));
    void impactAsync(ImpactFeedbackStyle.Light);
    const timer = setTimeout(() => (left > 1 ? setLeft(left - 1) : onDone()), 1000);
    return () => clearTimeout(timer);
  }, [left, onDone]);
  return (
    <View className="flex-1 items-center justify-center">
      <Pop key={left}>
        <Text allowFontScaling={false} className="font-headline text-[120px] leading-[136px] text-ink">
          {left}
        </Text>
      </Pop>
    </View>
  );
}

type Answers = Array<number | null>;

function Progress({ answers, total }: { answers: Answers; total: number }) {
  return (
    <View className="flex-row gap-1.5">
      {Array.from({ length: total }, (_, index) => {
        const answer = answers[index];
        const color = answer === undefined ? "bg-sand" : answer === null ? "bg-line-deep" : "bg-mind";
        return <View key={index} className={`h-1.5 flex-1 rounded-full ${color}`} />;
      })}
    </View>
  );
}

/** The answer moves on by itself once it is right, so a full one that is still here is wrong. */
function Problem({ text, typed, wrong }: { text: string; typed: string; wrong: boolean }) {
  const { t } = useTranslation();
  const problem = spoken(text, t);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(problem);
  }, [problem]);
  const color = wrong ? "text-bad" : "text-mind";
  return (
    <View className="flex-1 items-center justify-center gap-2">
      <Pop key={text} className="w-full">
        <Text
          accessibilityRole="header"
          accessibilityLabel={problem}
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          className="text-center font-headline text-[64px] leading-[76px] text-ink"
        >
          {text}
        </Text>
      </Pop>
      <View
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={
          typed === "" ? t("maths.noAnswer") : wrong ? t("maths.wrong", { answer: typed }) : typed
        }
        className="h-[56px] flex-row items-center gap-1"
      >
        <Text allowFontScaling={false} className={`font-headline text-[46px] leading-[56px] ${color}`}>
          {typed}
        </Text>
        <View className={`h-11 w-[3px] rounded-full ${wrong ? "bg-bad" : "bg-mind"}`} />
      </View>
    </View>
  );
}

function Result({ result, onAgain }: { result: RoundResult; onAgain: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { level, solved, problems, pass, timeMs, earned, fast, newBest, rounds } = result;
  const limit = limitText(fast.seconds, t);
  const coin = t("coins.mind");
  const [title, note] =
    earned === 0
      ? [t("maths.nothing", { coin }), t("maths.solveToEarn", { pass, problems })]
      : [
          `+${earned} ${coin}`,
          earned === fast.coins
            ? t("maths.fast", { limit })
            : t("maths.under", { points: fast.coins, limit }),
        ];
  return (
    <SafeArea className="flex-1 bg-canvas">
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, gap: 24, paddingHorizontal: 20, paddingVertical: 24 }}
      >
        <View className="flex-1 items-center justify-center gap-3">
          {newBest ? (
            <Pop order={2}>
              <QuietPill label={t("maths.newBest")} />
            </Pop>
          ) : null}
          <Pop className="w-full">
            <Text
              accessibilityRole="header"
              allowFontScaling={false}
              numberOfLines={1}
              adjustsFontSizeToFit
              className="text-center font-headline text-[88px] leading-[104px] text-ink"
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {timeText(timeMs)}
              {timeMs < 60_000 ? <Text className="text-[32px]"> {t("units.sec")}</Text> : null}
            </Text>
          </Pop>
          <Text className={`text-center text-ink-soft ${TYPE.body}`}>
            {t("maths.solved", { level: t(`maths.${level}`), solved, problems })}
          </Text>
          <Rise order={3} className="pt-3">
            <View
              className={`flex-row items-center gap-4 rounded-[20px] px-5 py-4 ${earned > 0 ? COINS.mind.soft : "bg-sand"}`}
            >
              <Icon name={COINS.mind.icon} size={26} color={earned > 0 ? COINS.mind.color : "ink-soft"} />
              <View className="shrink">
                <Text className="font-title text-[18px] leading-6 text-ink">{title}</Text>
                <Text className={`text-ink-soft ${TYPE.note}`}>{note}</Text>
              </View>
            </View>
          </Rise>
        </View>
        <View className="gap-2">
          {rounds.left > 0 ? <Button title={t("maths.playAgain")} onPress={onAgain} /> : null}
          <Button
            title={t("common.done")}
            kind={rounds.left > 0 ? "secondary" : "primary"}
            onPress={() => router.dismissTo("/")}
          />
          <Text className={`pt-1 text-center text-ink-soft ${TYPE.note}`}>
            {rounds.left > 0 ? t("common.leftToday", rounds) : t("maths.noRounds")}
          </Text>
        </View>
      </ScrollView>
    </SafeArea>
  );
}

function Game({ round, onAgain }: { round: Round; onAgain: () => void }) {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const finish = useFinishRound(round.id);
  const [startsAt, setStartsAt] = useState<number>();
  const [answers, setAnswers] = useState<Answers>([]);
  const [typed, setTyped] = useState("");
  const [leaving, setLeaving] = useState(false);
  const { problems, skipSeconds, countdownSeconds } = round;
  const problem = problems[answers.length];

  usePreventRemove(!finish.data && !leaving, ({ repeat }) =>
    Alert.alert(t("maths.leaveTitle"), t("maths.leaveText"), [
      { text: t("maths.stay"), style: "cancel" },
      {
        text: t("maths.leave"),
        style: "destructive",
        onPress: () => {
          setLeaving(true);
          repeat();
        },
      },
    ]),
  );

  if (finish.data) {
    return <Result result={finish.data} onAgain={onAgain} />;
  }

  const answer = (value: number | null) => {
    const all = [...answers, value];
    setAnswers(all);
    setTyped("");
    if (all.length === problems.length) {
      finish.mutate(all);
    }
  };
  const full = problem !== undefined && typed.length >= String(problem.answer).length;
  const press = (digit: number) => {
    if (!problem || full) {
      return;
    }
    const next = typed === "0" ? String(digit) : `${typed}${digit}`;
    if (Number(next) === problem.answer) {
      void impactAsync(ImpactFeedbackStyle.Light);
      answer(problem.answer);
      return;
    }
    setTyped(next);
    if (next.length >= String(problem.answer).length) {
      void notificationAsync(NotificationFeedbackType.Error);
    }
  };

  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="gap-4 px-5 py-3">
        <View className="flex-row items-center justify-between">
          <RoundButton icon="x" label={t("maths.leave")} onPress={goBack} />
          {problem && startsAt !== undefined ? (
            <>
              <Timer
                startsAt={startsAt}
                addedMs={answers.filter((given) => given === null).length * skipSeconds * 1000}
              />
              <QuietPill label={t("common.stepOf", { step: answers.length + 1, total: problems.length })} />
            </>
          ) : null}
        </View>
        <Progress answers={answers} total={problems.length} />
      </View>
      {startsAt === undefined ? (
        <Countdown seconds={countdownSeconds} onDone={() => setStartsAt(Date.now())} />
      ) : problem ? (
        <View className="flex-1 px-4 pb-4">
          <Problem text={problem.text} typed={typed} wrong={full} />
          <NumberPad
            skipSeconds={skipSeconds}
            onDigit={press}
            onDelete={() => setTyped(typed.slice(0, -1))}
            onSkip={() => answer(null)}
          />
        </View>
      ) : finish.isError ? (
        <View className="flex-1 justify-center gap-4 px-8">
          <ErrorText>{messageOf(finish.error, t)}</ErrorText>
          <Text className={`text-center text-ink-soft ${TYPE.body}`}>{t("maths.answersKept")}</Text>
          <Button title={t("common.tryAgain")} kind="secondary" onPress={() => finish.mutate(answers)} />
        </View>
      ) : (
        <Waiting text={t("maths.checking")} />
      )}
    </SafeArea>
  );
}

function Waiting({ text }: { text: string }) {
  return (
    <View className="flex-1 justify-center gap-4">
      <ActivityIndicator colorClassName="accent-ink" size="large" />
      <Text className={`text-center text-ink-soft ${TYPE.body}`}>{text}</Text>
    </View>
  );
}

function Play({ level }: { level: Level }) {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const [key, setKey] = useState(randomUUID);
  const { mutate, data, isError, error } = useStartRound();
  useEffect(() => mutate({ key, level }), [mutate, key, level]);
  if (data) {
    return <Game key={data.id} round={data} onAgain={() => setKey(randomUUID())} />;
  }
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="px-5 py-3">
        <RoundButton icon="arrow-left" label={t("common.back")} onPress={goBack} />
      </View>
      {isError ? (
        <View className="flex-1 justify-center gap-4 px-8">
          <ErrorText>{messageOf(error, t)}</ErrorText>
          {error instanceof FriendlyError ? (
            <Button title={t("common.back")} kind="secondary" onPress={goBack} />
          ) : (
            <Button title={t("common.tryAgain")} kind="secondary" onPress={() => mutate({ key, level })} />
          )}
        </View>
      ) : (
        <Waiting text={t("maths.writing")} />
      )}
    </SafeArea>
  );
}

export default function PlayMathsScreen() {
  const { level } = useLocalSearchParams<{ level?: string }>();
  return isLevel(level) ? <Play level={level} /> : <Redirect href="/maths" />;
}
