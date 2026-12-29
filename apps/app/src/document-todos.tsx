import { File } from "expo-file-system";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { Cat } from "@/cat";
import { CoinPill } from "@/coins";
import { TYPE } from "@/design";
import { messageOf, useReward } from "@/me";
import { MotionView, Pop, Rise } from "@/motion";
import { useLanguage, useSettings } from "@/settings";
import { dueText, pickDue, useSaveTodos } from "@/todos";
import type { Found, Todos } from "@/todos";
import { Button, ErrorText, Icon } from "@/ui";

const CAT_WIDTH = 150;
const PAGE = { width: 196, height: 112 };
const BEAM = 26;
const LINES = ["w-1/2", "w-full", "w-4/5", "w-full", "w-2/3"];
const SWEEP = { duration: 1300, easing: Easing.inOut(Easing.quad) };
const GLANCE_MS = 1300;
const LEAN = 6;

/** Undefined when they go back without one. */
export const pickDocument = async () => {
  const { result } = await File.pickFileAsync({ mimeTypes: ["application/pdf", "image/*"] });
  return result ?? undefined;
};

export function DocumentButton({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-[60px] flex-row items-center gap-3 rounded-[20px] border border-line bg-canvas px-3 py-2.5 active:opacity-70 ${disabled ? "opacity-50" : ""}`}
    >
      <View className="h-10 w-10 items-center justify-center rounded-2xl bg-mind-soft">
        <Icon name="file-text" size={20} color="mind" />
      </View>
      <View className="flex-1">
        <Text className={`text-ink ${TYPE.title}`}>{t("todos.fromDocument")}</Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>{t("todos.fromDocumentNote")}</Text>
      </View>
      <Icon name="chevron-right" size={20} color="ink-soft" />
    </Pressable>
  );
}

/** The cat puts its glasses on and follows a light down the page. */
export function ReadingCat() {
  const { t } = useTranslation();
  const outfit = useSettings((settings) => settings.outfit);
  const [tilt, setTilt] = useState(-LEAN);
  const at = useSharedValue(0);
  useEffect(() => {
    at.set(withRepeat(withTiming(1, SWEEP), -1, true, undefined, ReduceMotion.System));
    const glance = setInterval(() => setTilt((leaning) => -leaning), GLANCE_MS);
    return () => clearInterval(glance);
  }, [at]);
  const beam = useAnimatedStyle(() => ({
    transform: [{ translateY: at.get() * (PAGE.height - BEAM) }],
  }));
  return (
    <View
      accessible
      accessibilityLabel={t("todos.reading")}
      accessibilityLiveRegion="polite"
      className="items-center gap-4 pb-2"
    >
      <Pop className="items-center">
        <Cat width={CAT_WIDTH} arm="down" tilt={tilt} outfit={{ ...outfit, face: "glasses" }} />
        <View style={{ marginTop: -36 }}>
          <View
            className="gap-2.5 overflow-hidden rounded-[12px] border border-line-deep bg-canvas px-4 pt-5"
            style={PAGE}
          >
            {LINES.map((width, index) => (
              <View key={`${index} ${width}`} className={`h-1.5 rounded-full bg-line-deep ${width}`} />
            ))}
            <MotionView
              className="absolute inset-x-0 top-0 border-b-2 border-brand bg-brand/20"
              style={[{ height: BEAM }, beam]}
            />
          </View>
          <View className="absolute -top-2 left-5 h-5 w-8 rounded-full border border-line bg-white" />
          <View className="absolute -top-2 right-5 h-5 w-8 rounded-full border border-line bg-white" />
        </View>
      </Pop>
      <Text className={`px-4 text-center text-ink-soft ${TYPE.body}`}>{t("todos.reading")}</Text>
    </View>
  );
}

function FoundRow({
  draft: { title, proof, currency },
  due,
  todos,
  picked,
  onToggle,
  onDue,
}: {
  draft: Found["drafts"][number];
  due: string;
  todos: Todos;
  picked: boolean;
  onToggle: () => void;
  onDue: (due: string) => void;
}) {
  const { t } = useTranslation();
  const language = useLanguage();
  const reward = useReward();
  return (
    <View className={`flex-row gap-3 py-3.5 ${picked ? "" : "opacity-50"}`}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`${title}. ${proof}`}
        accessibilityState={{ checked: picked }}
        hitSlop={{ top: 12, bottom: 12, left: 16, right: 12 }}
        onPress={onToggle}
        className={`h-6 w-6 items-center justify-center rounded-full ${picked ? "bg-ink" : "border-2 border-line-deep"}`}
      >
        {picked ? <Icon name="check" size={14} color="on-ink" /> : null}
      </Pressable>
      <View className="flex-1 gap-1">
        <Pressable accessible={false} onPress={onToggle} className="gap-1">
          <View className="flex-row items-start justify-between gap-2">
            <Text className={`flex-1 text-ink ${TYPE.title}`}>{title}</Text>
            <CoinPill currency={currency} points={reward(todos.rewards.onTime)} />
          </View>
          <Text className={`text-ink-soft ${TYPE.note}`}>{proof}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${dueText(due, todos.today, t, language)}. ${t("todos.changeDate")}`}
          hitSlop={{ top: 6, bottom: 12, left: 8, right: 16 }}
          onPress={() => pickDue(due, todos, onDue)}
          className="min-h-7 justify-center self-start active:opacity-70"
        >
          <Text className={`text-mind ${TYPE.label}`}>{dueText(due, todos.today, t, language)}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** What the document asks for. They choose what goes on their list. */
export function FoundTodos({
  found: { drafts, pagesRead },
  todos,
  onSaved,
}: {
  found: Found;
  todos: Todos;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const save = useSaveTodos();
  const [skipped, setSkipped] = useState<Array<string>>([]);
  const [moved, setMoved] = useState<Record<string, string>>({});
  const picked = drafts.flatMap(({ id, due }) =>
    skipped.includes(id) ? [] : [{ id, due: moved[id] ?? due }],
  );
  return (
    <>
      <Rise className="gap-1">
        <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
          {t("todos.found", { count: drafts.length })}
        </Text>
        {pagesRead === null ? null : (
          <Text className={`text-ink-soft ${TYPE.note}`}>{t("todos.pagesRead", { count: pagesRead })}</Text>
        )}
      </Rise>
      <ScrollView style={{ maxHeight: height * 0.52 }} showsVerticalScrollIndicator={false}>
        {drafts.map((draft, index) => (
          <Rise key={draft.id} order={index + 1} className={index === 0 ? "" : "border-t border-line"}>
            <FoundRow
              draft={draft}
              due={moved[draft.id] ?? draft.due}
              todos={todos}
              picked={!skipped.includes(draft.id)}
              onToggle={() =>
                setSkipped((ids) =>
                  ids.includes(draft.id) ? ids.filter((id) => id !== draft.id) : [...ids, draft.id],
                )
              }
              onDue={(due) => setMoved((dues) => ({ ...dues, [draft.id]: due }))}
            />
          </Rise>
        ))}
      </ScrollView>
      {save.error ? <ErrorText>{messageOf(save.error, t)}</ErrorText> : null}
      <Button
        title={t("todos.add", { count: picked.length })}
        busy={save.isPending}
        disabled={picked.length === 0}
        onPress={() => save.mutate(picked, { onSuccess: onSaved })}
      />
    </>
  );
}
