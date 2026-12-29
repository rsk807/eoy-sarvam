import type { ReactNode } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { CAT_RATIO, Cat } from "@/cat";
import type { Pose } from "@/cat";
import { CARD, TYPE } from "@/design";
import { Pop } from "@/motion";
import { SpeechBubble } from "@/speech-bubble";
import { Icon } from "@/ui";
import type { IconName } from "@/ui";

/** On a small screen the cat makes room for the answers, and leaves when it would be smaller than this. */
const SMALLEST = 72;
const LARGEST_PART = 0.2;

/** The cat says something, and stands on a card with what to do about it. */
export function CatStage({
  words,
  pose,
  room,
  view,
  hops = 0,
  children,
}: {
  words: string;
  pose: Pose;
  /** The height that everything else on the screen needs. */
  room: number;
  /** What the card shows. Something else arrives with a small motion. */
  view: string;
  hops?: number;
  children: ReactNode;
}) {
  const { height } = useWindowDimensions();
  const tall = Math.min(height * LARGEST_PART, height - room);
  return (
    <View>
      <View className={`items-center gap-4 ${tall < SMALLEST ? "pb-4" : ""}`}>
        <SpeechBubble>{words}</SpeechBubble>
        {tall < SMALLEST ? null : <Cat width={tall / CAT_RATIO} hops={hops} {...pose} />}
      </View>
      <View className={`overflow-hidden ${CARD}`}>
        <Pop key={view}>{children}</Pop>
      </View>
    </View>
  );
}

/** Four answers in one card. */
export function ChoiceGrid<Id extends string>({
  choices,
  onPick,
}: {
  choices: ReadonlyArray<{ id: Id; icon: IconName; title: string }>;
  onPick: (id: Id) => void;
}) {
  return (
    <View className="flex-row flex-wrap">
      {choices.map(({ id, icon, title }, index) => (
        <Pressable
          key={id}
          accessibilityRole="button"
          onPress={() => onPick(id)}
          className={`min-h-[72px] w-1/2 flex-row items-center gap-2.5 border-line px-4 py-3 active:opacity-70 ${index % 2 === 0 ? "" : "border-l"} ${index < 2 ? "" : "border-t"}`}
        >
          <Icon name={icon} size={22} />
          <Text maxFontSizeMultiplier={1.4} className={`flex-1 text-ink ${TYPE.title}`}>
            {title}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export type Action = {
  id: string;
  icon: IconName;
  /** The background class behind the icon. */
  soft: string;
  title: string;
  note: string;
  onPress: () => void;
};

/** Things to do in one card, below each other. */
export function ActionRows({ actions, busy = false }: { actions: Array<Action>; busy?: boolean }) {
  return actions.map(({ id, icon, soft, title, note, onPress }, index) => (
    <Pressable
      key={id}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${note}`}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      className={`min-h-[60px] flex-row items-center gap-3 px-4 py-2.5 active:opacity-70 ${index === 0 ? "" : "border-t border-line"} ${busy ? "opacity-50" : ""}`}
    >
      <View className={`h-10 w-10 items-center justify-center rounded-2xl ${soft}`}>
        <Icon name={icon} />
      </View>
      <View className="flex-1">
        <Text className={`text-ink ${TYPE.title}`}>{title}</Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>{note}</Text>
      </View>
      <Icon name="chevron-right" color="ink-soft" />
    </Pressable>
  ));
}
