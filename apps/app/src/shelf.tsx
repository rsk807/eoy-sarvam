import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Keyframe } from "react-native-reanimated";

import { Cat } from "@/cat";
import { TYPE } from "@/design";
import { EASE, MotionView } from "@/motion";
import { Sticker } from "@/sticker";
import type { StickerName } from "@/sticker-art";
import type { Stop } from "@/tour-steps";
import { useStop } from "@/tour-stops";

const THING = 72;
/** From the top of a row to the board that its things stand on. */
const BOARD_TOP = 78;
const BOARD = 14;
const BRACKET = 16;

const CAT = 140;
/** How much of the cat shows above the sheet. */
const PEEK = 104;

// Made anew for each thing, because setting the delay changes the keyframe itself.
const drop = (order: number) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ translateY: -46 }, { rotate: "-7deg" }] },
    55: { opacity: 1, transform: [{ translateY: 0 }, { rotate: "3deg" }], easing: EASE },
    75: { opacity: 1, transform: [{ translateY: -7 }, { rotate: "-1deg" }] },
    100: { opacity: 1, transform: [{ translateY: 0 }, { rotate: "0deg" }] },
  })
    .duration(560)
    .delay(120 + order * 60);

/** Comes up from behind the edge of a sheet, of which it covers this height. */
export const climb = (height: number) =>
  new Keyframe({
    0: { transform: [{ translateY: height }] },
    70: { transform: [{ translateY: -4 }], easing: EASE },
    100: { transform: [{ translateY: 0 }] },
  })
    .duration(480)
    .delay(260);

/** The cat looks over the top edge of a sheet and waves. */
export function PeekingCat() {
  return (
    <View
      pointerEvents="none"
      className="absolute right-2 overflow-hidden"
      style={{ top: -PEEK, width: CAT + 32, height: PEEK + 1 }}
    >
      <MotionView entering={climb(PEEK)}>
        <Cat width={CAT} arm="wave" />
      </MotionView>
    </View>
  );
}

/** A thing on the shelf, with its name and what it pays below the board. A higher order lands later. */
export function Thing({
  order,
  name,
  title,
  pay,
  stop,
  onPress,
}: {
  order: number;
  name: StickerName;
  title: string;
  pay?: ReactNode;
  /** What the tour calls it. */
  stop: Stop;
  onPress: () => void;
}) {
  return (
    <Pressable
      ref={useStop(stop)}
      accessibilityRole="button"
      onPress={onPress}
      className="flex-1 items-center px-1 active:opacity-70"
    >
      <MotionView
        entering={drop(order)}
        className="justify-end"
        style={{ height: BOARD_TOP, marginBottom: BOARD + BRACKET }}
      >
        <Sticker name={name} size={THING} />
      </MotionView>
      <Text numberOfLines={2} className={`text-center text-ink ${TYPE.title}`}>
        {title}
      </Text>
      {pay}
    </Pressable>
  );
}

/** A board on the wall. Its things stand on it side by side. */
export function Shelf({ children }: { children: ReactNode }) {
  return (
    <View className="flex-row">
      <View pointerEvents="none" className="absolute inset-x-0" style={{ top: BOARD_TOP }}>
        <View className="flex-row justify-between px-8" style={{ paddingTop: BOARD - 2 }}>
          <View className="w-[9px] rounded-b-[5px] bg-wood-deep" style={{ height: BRACKET }} />
          <View className="w-[9px] rounded-b-[5px] bg-wood-deep" style={{ height: BRACKET }} />
        </View>
        <View className="absolute inset-x-0 top-0 rounded-full bg-wood" style={{ height: BOARD }} />
      </View>
      {children}
    </View>
  );
}
