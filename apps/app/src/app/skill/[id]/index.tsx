import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { Text, View } from "react-native";

import { CARD, Page, RoundButton, TYPE, useGoBack } from "@/design";
import { findSkill } from "@/mock/skills";
import type { Skill } from "@/mock/skills";
import { SKILL_REWARD } from "@/rewards";
import { SpeakBar } from "@/speak-bar";
import { Tag } from "@/tag";
import { Button, Icon } from "@/ui";
import type { IconName } from "@/ui";

function Point({
  icon,
  color,
  soft,
  title,
  text,
}: {
  icon: IconName;
  color: string;
  soft: string;
  title: string;
  text: string;
}) {
  return (
    <View className="flex-row items-start gap-2">
      <View className={`mt-0.5 h-7 w-7 items-center justify-center rounded-2xl ${soft}`}>
        <Icon name={icon} size={18} color={color} />
      </View>
      <View className="flex-1 gap-1">
        <Text className={`text-ink ${TYPE.title}`}>{title}</Text>
        <Text className="font-note text-[13px] leading-[21px] text-ink-soft">
          {text.split("`").map((part, index) =>
            index % 2 === 1 ? (
              <Text key={index} className="bg-sand font-code-soft text-[12px]">
                {` ${part} `}
              </Text>
            ) : (
              part
            ),
          )}
        </Text>
      </View>
    </View>
  );
}

function Lesson({ skill: { id, name, title, problem, fix, example } }: { skill: Skill }) {
  const router = useRouter();
  const goBack = useGoBack();
  const spoken = [title, problem.title, problem.text, fix.title, fix.text].join(". ").replaceAll("`", "");
  return (
    <Page
      gap={12}
      footer={
        <View className="pb-2">
          <Button
            title="Got it, Start 4-Card Quiz"
            trailingIcon="arrow-right"
            onPress={() => router.navigate({ pathname: "/skill/[id]/quiz", params: { id } })}
          />
        </View>
      }
    >
      <View className="gap-2 pt-1">
        <View className="flex-row items-center justify-between gap-2">
          <RoundButton icon="arrow-left" label="Back to tracks" size={40} onPress={goBack} />
          <Tag label="Step 1 of 2 · Learn" tone="mind" />
          <Tag label={`+${SKILL_REWARD} Mind`} tone="plain" code />
        </View>
        <View className="flex-row gap-1">
          <View className="h-1.5 flex-1 rounded-full bg-mind" />
          <View className="h-1.5 flex-1 rounded-full bg-line" />
        </View>
      </View>

      <View className="flex-1 justify-center gap-3">
        <View className="gap-1">
          <Text className="font-label text-[12px] uppercase leading-4 tracking-[0.6px] text-mind">
            {name}
          </Text>
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            {title}
          </Text>
        </View>
        <View className={`gap-3 p-4 ${CARD}`}>
          <Point icon="lightbulb" color="#B45309" soft="bg-strength-soft" {...problem} />
          <View className="border-t border-line pt-3">
            <Point icon="circle-check" color="#0D9488" soft="bg-health-soft" {...fix} />
          </View>
          <View className="rounded-2xl border border-line bg-sand p-3">
            <Text className="font-code text-[12px] leading-5 text-good">{example.note}</Text>
            {example.lines.map(({ text, inner }, index) => (
              <Text
                key={index}
                className={`font-code-soft text-[12px] leading-5 ${inner ? "pl-4 text-mind" : "text-ink"}`}
              >
                {text}
              </Text>
            ))}
          </View>
        </View>
        <SpeakBar text={spoken} />
      </View>
    </Page>
  );
}

export default function SkillLessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const skill = findSkill(id);
  return skill ? <Lesson skill={skill} /> : <Redirect href="/skill" />;
}
