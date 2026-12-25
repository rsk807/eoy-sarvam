import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { findSkill } from "@/mock/skills";
import type { Skill } from "@/mock/skills";
import { Answers, Feedback, QuestionCard, QuizPage } from "@/quiz";
import { SKILL_REWARD, QUIZ_PASS } from "@/rewards";
import { Button } from "@/ui";

function SkillQuiz({ skill: { id, questions } }: { skill: Skill }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [chosen, setChosen] = useState<number>();
  const question = questions[index];

  if (!question) {
    return null;
  }

  const marked = chosen !== undefined;
  const right = chosen === question.answer;

  const choose = (option: number) => {
    setChosen(option);
    if (option === question.answer) {
      setCorrect(correct + 1);
    }
  };

  const next = () => {
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setChosen(undefined);
    } else if (correct >= QUIZ_PASS) {
      router.replace({
        pathname: "/reward",
        params: { title: "Quiz passed", currency: "mind", amount: SKILL_REWARD },
      });
    } else {
      router.replace({
        pathname: "/retry",
        params: {
          reason: `You got ${correct} of ${questions.length} right. You need ${QUIZ_PASS}.`,
          to: `/skill/${id}`,
        },
      });
    }
  };

  return (
    <QuizPage label="Skill Quiz" step={index + 1} total={questions.length}>
      <QuestionCard question={question.question} />
      <Answers
        options={question.options}
        chosen={chosen}
        answer={marked ? question.answer : undefined}
        onChoose={choose}
      />
      <View className="gap-3 pt-1">
        {marked ? (
          <Feedback right={right} text={`${right ? "Spot on." : "Not quite."} ${question.why}`} />
        ) : null}
        <Button title="Continue" disabled={!marked} onPress={next} />
      </View>
    </QuizPage>
  );
}

export default function SkillQuizScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const skill = findSkill(id);
  return skill ? <SkillQuiz skill={skill} /> : <Redirect href="/skill" />;
}
