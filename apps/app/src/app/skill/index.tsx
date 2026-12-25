import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Page, PageHeader, TYPE } from "@/design";
import { SKILLS } from "@/mock/skills";
import { SKILL_REWARD } from "@/rewards";
import { Tag } from "@/tag";
import { Button } from "@/ui";

export default function SkillPickerScreen() {
  const router = useRouter();
  const [picked, setPicked] = useState(SKILLS[0]?.id);
  return (
    <Page
      gap={12}
      footer={
        <View className="pb-2">
          <Button
            title="Start Lesson"
            trailingIcon="arrow-right"
            disabled={picked === undefined}
            onPress={() => {
              if (picked !== undefined) {
                router.navigate({ pathname: "/skill/[id]", params: { id: picked } });
              }
            }}
          />
        </View>
      }
    >
      <View className="gap-3 pt-1">
        <PageHeader
          size="large"
          title="Pick a Skill Track"
          right={<Tag label={`+${SKILL_REWARD} Mind`} tone="mind" />}
        />
        <Text className={`text-ink-soft ${TYPE.note}`}>
          Quick 2-min lesson first, followed by a 4-card quiz.
        </Text>
      </View>
      <View className="flex-1 justify-center gap-2" accessibilityRole="radiogroup">
        {SKILLS.map(({ id, name, summary }) => {
          const checked = id === picked;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ checked }}
              onPress={() => setPicked(id)}
              className={`min-h-[70px] flex-row items-center justify-between gap-3 rounded-[20px] bg-card p-3 ${checked ? "border-2 border-ink" : "border border-line"}`}
            >
              <View className="flex-1 gap-1">
                <Text className={`text-ink ${TYPE.title}`}>{name}</Text>
                <Text className={`text-ink-soft ${TYPE.note}`}>{summary}</Text>
              </View>
              <View
                className={`h-5 w-5 items-center justify-center rounded-full border-2 ${checked ? "border-ink" : "border-line"}`}
              >
                {checked ? <View className="h-2.5 w-2.5 rounded-full bg-ink" /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Page>
  );
}
