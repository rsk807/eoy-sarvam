import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { CARD, TYPE } from "@/design";
import { messageOf } from "@/me";
import { Answers, QuestionCard, QuizLoading, QuizPage } from "@/quiz";
import { useAnswerQuiz, useQuiz, useReadingProgress } from "@/reading";
import { QUIZ_PASS } from "@/rewards";
import { Button, ErrorText, Icon } from "@/ui";

export default function QuizScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const language = useReadingProgress((state) => state.language);
  const quiz = useQuiz(id, language);
  const hand = useAnswerQuiz(id, language);
  const [answers, setAnswers] = useState<Array<number>>([]);
  const [chosen, setChosen] = useState<number>();
  const questions = quiz.data ?? [];
  const question = questions[answers.length];

  const handIn = (all: Array<number>) =>
    hand.mutate(all, {
      onSuccess: ({ earned }) => {
        if (earned > 0) {
          router.replace({
            pathname: "/reward",
            params: { title: "Quiz passed", currency: "mind", amount: earned, paid: 1 },
          });
        }
      },
    });

  const next = () => {
    if (chosen === undefined) {
      return;
    }
    const all = [...answers, chosen];
    setChosen(undefined);
    setAnswers(all);
    if (all.length === questions.length) {
      handIn(all);
    }
  };

  const restart = () => {
    hand.reset();
    setAnswers([]);
    setChosen(undefined);
  };

  if (hand.data && hand.data.earned === 0) {
    const { correct, passed, results } = hand.data;
    return (
      <QuizPage label="AI Quiz" total={questions.length}>
        <View className="flex-1 gap-3 pt-2">
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            {correct} of {questions.length} right
          </Text>
          <Text className={`text-ink-soft ${TYPE.body}`}>
            {passed
              ? "You already earned Mind for this quiz today."
              : `You need ${QUIZ_PASS} to earn Mind. Have another look at the chapter and try again.`}
          </Text>
          {questions.map((item, index) => {
            const result = results[index];
            const right = result?.answer === answers[index];
            return (
              <View key={item.question} className={`gap-1 p-4 ${CARD}`}>
                <View className="flex-row items-start gap-2">
                  <Icon name={right ? "circle-check" : "circle-x"} color={right ? "#15803D" : "#DC2626"} />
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
          {passed ? null : <Button title="Try again" onPress={restart} />}
          <Button
            title="Back to Dashboard"
            kind={passed ? "primary" : "secondary"}
            onPress={() => router.dismissTo("/")}
          />
        </View>
      </QuizPage>
    );
  }

  if (!question) {
    const failed = quiz.isError || hand.isError;
    return (
      <QuizPage label="AI Quiz" total={questions.length}>
        {failed ? (
          <View className="flex-1 justify-center gap-4 px-3">
            <ErrorText>{messageOf(quiz.error ?? hand.error)}</ErrorText>
            <Button
              title="Try again"
              kind="secondary"
              busy={quiz.isFetching}
              onPress={() => (hand.isError ? handIn(answers) : void quiz.refetch())}
            />
          </View>
        ) : (
          <QuizLoading text={hand.isIdle ? "Writing your questions" : "Marking your answers"} />
        )}
      </QuizPage>
    );
  }

  return (
    <QuizPage
      label="AI Quiz"
      step={answers.length + 1}
      total={questions.length}
      footer={
        <Button
          title={answers.length + 1 === questions.length ? "See the Result" : "Continue"}
          disabled={chosen === undefined}
          onPress={next}
        />
      }
    >
      <QuestionCard question={question.question} />
      <Answers options={question.options} chosen={chosen} onChoose={setChosen} />
    </QuizPage>
  );
}
