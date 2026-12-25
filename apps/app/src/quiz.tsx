import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { CARD, TYPE, useGoBack } from "@/design";
import { Tag } from "@/tag";
import { Icon, SafeArea } from "@/ui";

const LETTERS = ["A", "B", "C", "D"];

/** Spreads its sections over the height of the screen, and scrolls when they do not fit. */
export function QuizPage({
  label,
  step,
  total,
  footer,
  children,
}: {
  label: string;
  /** Undefined while there is no question to show. */
  step?: number;
  total: number;
  /** Stays at the bottom of the screen, however long the question is. */
  footer?: ReactNode;
  children: ReactNode;
}) {
  const goBack = useGoBack();
  return (
    <SafeArea className="flex-1 bg-canvas">
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "space-between",
          gap: 12,
          paddingHorizontal: 20,
          paddingTop: 28,
          paddingBottom: footer ? 12 : 32,
        }}
      >
        <View className="gap-2">
          <View className="flex-row items-center gap-3">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={6}
              onPress={goBack}
              className="h-9 w-9 items-center justify-center rounded-full border border-line bg-card active:opacity-70"
            >
              <Icon name="x" size={18} />
            </Pressable>
            {step === undefined ? null : (
              <>
                <View className="h-2 flex-1 overflow-hidden rounded-full border border-line bg-sand">
                  <View
                    className="h-full rounded-full bg-mind"
                    style={{ width: `${(step / total) * 100}%` }}
                  />
                </View>
                <Text
                  className={`text-ink-soft ${TYPE.label}`}
                  style={{ fontVariant: ["tabular-nums"] }}
                  accessible={false}
                >
                  {step} of {total}
                </Text>
              </>
            )}
          </View>
          {step === undefined ? null : (
            <View className="flex-row items-center justify-between">
              <Text className={`text-ink-soft ${TYPE.label}`}>
                Question {step} of {total}
              </Text>
              <Tag label={label} tone="mind" />
            </View>
          )}
        </View>
        {children}
      </ScrollView>
      {footer ? <View className="gap-3 px-5 pb-8 pt-2">{footer}</View> : null}
    </SafeArea>
  );
}

export function QuestionCard({ question }: { question: string }) {
  return (
    <View className={`p-4 ${CARD}`}>
      <Text accessibilityRole="header" className="font-headline text-[20px] leading-[26px] text-ink">
        {question}
      </Text>
    </View>
  );
}

export function Answers({
  options,
  chosen,
  onChoose,
}: {
  options: Array<string>;
  chosen: number | undefined;
  onChoose: (index: number) => void;
}) {
  return (
    <View className="gap-2" accessibilityRole="radiogroup">
      {options.map((option, index) => {
        const selected = chosen === index;
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityLabel={option}
            accessibilityState={{ checked: selected }}
            onPress={() => onChoose(index)}
            className={`min-h-[58px] flex-row items-center gap-3 rounded-[20px] bg-card p-3 ${selected ? "border-2 border-ink" : "border border-line"}`}
          >
            <View
              className={`h-8 w-8 items-center justify-center rounded-2xl ${selected ? "bg-ink" : "bg-sand"}`}
            >
              <Text className={`${selected ? "text-white" : "text-ink"} ${TYPE.label}`}>
                {LETTERS[index]}
              </Text>
            </View>
            <Text className={`flex-1 text-ink ${selected ? TYPE.title : TYPE.body}`}>{option}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function QuizLoading({ text }: { text: string }) {
  return (
    <View className="flex-1 justify-center gap-4">
      <ActivityIndicator color="#111318" size="large" />
      <Text className={`text-center text-ink-soft ${TYPE.body}`}>{text}</Text>
    </View>
  );
}
