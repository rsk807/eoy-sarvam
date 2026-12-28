import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { SlideInRight } from "react-native-reanimated";

import { CARD, TYPE, useGoBack } from "@/design";
import { messageOf } from "@/me";
import { EASE, MotionView } from "@/motion";
import { Answers, Question, QuizPage } from "@/quiz";
import { useAnswerQuiz, useQuiz, useReadingLanguage } from "@/reading";
import { QUIZ_PASS } from "@/rewards";
import { Button, ErrorText, Icon } from "@/ui";
import { Waiting } from "@/waiting";

export default function QuizScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const language = useReadingLanguage();
  const quiz = useQuiz(id, language);
  const hand = useAnswerQuiz(id, language);
  const [answers, setAnswers] = useState<Array<number>>([]);
  const [chosen, setChosen] = useState<number>();
  const questions = quiz.data ?? [];
  const question = questions[answers.length];

  const next = () => {
    if (chosen === undefined) {
      return;
    }
    const all = [...answers, chosen];
    setChosen(undefined);
    setAnswers(all);
    if (all.length === questions.length) {
      hand.mutate(all);
    }
  };

  const restart = () => {
    hand.reset();
    setAnswers([]);
    setChosen(undefined);
  };

  if (hand.data) {
    const { correct, passed, earned, results } = hand.data;
    return (
      <QuizPage total={questions.length}>
        <View className="flex-1 gap-3 pt-2">
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            {t("quiz.right", { correct, total: questions.length })}
          </Text>
          <Text className={`text-ink-soft ${TYPE.body}`}>
            {earned > 0
              ? t("common.earned", { points: earned, coin: t("coins.mind") })
              : passed
                ? t("quiz.alreadyEarned", { coin: t("coins.mind") })
                : t("quiz.failed", { pass: QUIZ_PASS, coin: t("coins.mind") })}
          </Text>
          {questions.map((item, index) => {
            const result = results[index];
            const right = result?.answer === answers[index];
            return (
              <View key={item.question} className={`gap-1 p-4 ${CARD}`}>
                <View className="flex-row items-start gap-2">
                  <Icon name={right ? "circle-check" : "circle-x"} color={right ? "good" : "bad"} />
                  <Text className={`flex-1 text-ink ${TYPE.title}`}>{item.question}</Text>
                </View>
                {passed && result ? (
                  <>
                    <Text className={`text-good ${TYPE.label}`}>{item.options[result.answer]}</Text>
                    <Text className={`text-ink-soft ${TYPE.note}`}>{result.why}</Text>
                  </>
                ) : null}
              </View>
            );
          })}
        </View>
        <View className="gap-3">
          {passed ? (
            <Button title={t("quiz.backToBook")} onPress={goBack} />
          ) : (
            <Button title={t("common.tryAgain")} onPress={restart} />
          )}
          <Button title={t("common.dashboard")} kind="secondary" onPress={() => router.dismissTo("/")} />
        </View>
      </QuizPage>
    );
  }

  if (!question) {
    const failed = quiz.isError || hand.isError;
    return (
      <QuizPage total={questions.length}>
        {failed ? (
          <View className="flex-1 justify-center gap-4 px-3">
            <ErrorText>{messageOf(quiz.error ?? hand.error, t)}</ErrorText>
            <Button
              title={t("common.tryAgain")}
              kind="secondary"
              busy={quiz.isFetching}
              onPress={() => (hand.isError ? hand.mutate(answers) : void quiz.refetch())}
            />
          </View>
        ) : (
          <Waiting text={t(hand.isIdle ? "quiz.writing" : "quiz.marking")} />
        )}
      </QuizPage>
    );
  }

  return (
    <QuizPage
      step={answers.length + 1}
      total={questions.length}
      footer={
        <Button
          title={t(answers.length + 1 === questions.length ? "quiz.seeResult" : "common.continue")}
          disabled={chosen === undefined}
          onPress={next}
        />
      }
    >
      <MotionView
        key={answers.length}
        entering={SlideInRight.duration(300).easing(EASE)}
        className="flex-1 gap-6"
      >
        <Question text={question.question} />
        <Answers options={question.options} chosen={chosen} onChoose={setChosen} />
      </MotionView>
      <Text className={`text-center text-ink-soft ${TYPE.note}`}>{t("quiz.writtenBy")}</Text>
    </QuizPage>
  );
}
