import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { messageOf } from "@/me";
import { useAnswerQuiz, useQuiz } from "@/reading";
import { TopBar } from "@/top-bar";
import { Button, Card, ErrorText, Heading, Icon, SafeArea } from "@/ui";

const LETTERS = ["A", "B", "C", "D"];

export default function QuizScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const quiz = useQuiz(id);
  const hand = useAnswerQuiz(id);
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
      <SafeArea className="flex-1 bg-canvas">
        <TopBar />
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 16, gap: 12 }}>
          <Heading>
            {correct} of {questions.length} right
          </Heading>
          <Text className="font-body text-base text-ink-soft">
            {earned > 0
              ? `You earned ${earned} Mind.`
              : passed
                ? "You already earned Mind for this quiz today."
                : "You need 3 to earn Mind. Have another look at the chapter and try again."}
          </Text>
          {questions.map((item, index) => {
            const result = results[index];
            const right = result?.answer === answers[index];
            return (
              <Card key={item.question} className="gap-1">
                <View className="flex-row items-start gap-2">
                  <Icon name={right ? "circle-check" : "circle-x"} color={right ? "#15803D" : "#DC2626"} />
                  <Text className="flex-1 font-strong text-base text-ink">{item.question}</Text>
                </View>
                {passed && result ? (
                  <>
                    <Text className="font-strong text-sm text-good">{item.options[result.answer]}</Text>
                    <Text className="font-body text-sm text-ink-soft">{result.why}</Text>
                  </>
                ) : null}
              </Card>
            );
          })}
          <View className="flex-1 justify-end gap-3 pt-4">
            {passed ? null : <Button title="Try again" onPress={restart} />}
            <Button
              title="Go to dashboard"
              kind={passed ? "primary" : "secondary"}
              onPress={() => router.dismissTo("/")}
            />
          </View>
        </ScrollView>
      </SafeArea>
    );
  }

  return (
    <SafeArea className="flex-1 bg-canvas">
      <TopBar>
        {question ? (
          <View
            className="flex-row gap-1.5"
            accessible
            accessibilityLabel={`Question ${answers.length + 1} of ${questions.length}`}
          >
            {questions.map((item, index) => (
              <View
                key={item.question}
                className={`h-1.5 flex-1 rounded-full ${index <= answers.length ? "bg-ink" : "bg-line"}`}
              />
            ))}
          </View>
        ) : null}
      </TopBar>
      {question ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 16, gap: 12 }}>
          <Heading className="pb-2 text-2xl">{question.question}</Heading>
          {question.options.map((option, index) => {
            const selected = chosen === index;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => setChosen(index)}
                className={`flex-row items-center gap-3 rounded-[20px] border-2 bg-card p-4 ${selected ? "border-ink" : "border-line"}`}
              >
                <View
                  className={`h-8 w-8 items-center justify-center rounded-full ${selected ? "bg-ink" : "bg-sand"}`}
                >
                  <Text className={`font-code text-sm ${selected ? "text-white" : "text-ink"}`}>
                    {LETTERS[index]}
                  </Text>
                </View>
                <Text className="flex-1 font-strong text-base text-ink">{option}</Text>
              </Pressable>
            );
          })}
          <View className="flex-1 justify-end gap-3 pt-4">
            <Button
              title={answers.length + 1 === questions.length ? "See the result" : "Next"}
              disabled={chosen === undefined}
              onPress={next}
            />
            <Text className="text-center font-body text-xs text-ink-soft">
              Written by Sarvam 105B from the chapter
            </Text>
          </View>
        </ScrollView>
      ) : (
        <View className="flex-1 justify-center gap-4 p-8">
          {quiz.isError || hand.isError ? (
            <>
              <ErrorText>{messageOf(quiz.error ?? hand.error)}</ErrorText>
              <Button
                title="Try again"
                kind="secondary"
                onPress={() => (hand.isError ? hand.mutate(answers) : void quiz.refetch())}
              />
            </>
          ) : (
            <>
              <ActivityIndicator color="#111318" size="large" />
              <Text className="text-center font-body text-base text-ink-soft">
                {hand.isPending ? "Marking your answers" : "Writing your questions"}
              </Text>
            </>
          )}
        </View>
      )}
    </SafeArea>
  );
}
