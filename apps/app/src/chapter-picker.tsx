import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Cat } from "@/cat";
import { useChapterNames } from "@/cat-tour";
import { BackButton, CARD, TYPE } from "@/design";
import { CHAPTERS } from "@/tour-steps";
import type { ChapterId } from "@/tour-steps";
import { Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

export type Part = "practice" | ChapterId;

const ICONS: Record<Part, IconName> = {
  practice: "quiz",
  home: "house",
  earn: "plus",
  tasks: "list-todo",
  friends: "users",
  profile: "cat",
};

/** For a replay, which can start at any chapter and goes on from there. */
export function ChapterPicker({ onPick, onBack }: { onPick: (part: Part) => void; onBack: () => void }) {
  const { t } = useTranslation();
  const names = { practice: t("practice.note"), ...useChapterNames() };
  const parts: Array<Part> = ["practice", ...CHAPTERS.map(({ id }) => id)];
  return (
    <SafeArea className="flex-1 bg-canvas">
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingVertical: 12 }}>
        <BackButton onPress={onBack} />
        <View className="mt-2 flex-row items-end justify-between gap-3">
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={1.2}
            className={`flex-1 pb-3 text-ink ${TYPE.headline}`}
          >
            {t("tour.pick")}
          </Text>
          <Cat width={92} arm="wave" />
        </View>
        <View className={`overflow-hidden ${CARD}`}>
          {parts.map((part, index) => (
            <Pressable
              key={part}
              accessibilityRole="button"
              onPress={() => onPick(part)}
              className={`min-h-[64px] flex-row items-center gap-3 px-4 py-3 active:opacity-70 ${index === 0 ? "" : "border-t border-line"}`}
            >
              <View className="w-7 items-center">
                <Icon name={ICONS[part]} size={22} />
              </View>
              <Text className={`flex-1 text-ink ${TYPE.title}`}>{names[part]}</Text>
              <Icon name="arrow-right" color="ink-soft" />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeArea>
  );
}
