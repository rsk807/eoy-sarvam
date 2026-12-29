import type { ReactNode } from "react";
import { Text, View } from "react-native";

import { Rise } from "@/motion";

const LOOKS = {
  card: { box: "bg-card px-5 py-4", tail: "bg-card", text: "text-ink text-[17px] leading-[25px]" },
  /** Smaller, and stands out on a dimmed screen. */
  ink: { box: "bg-ink pl-4 pr-2 pt-3 pb-2", tail: "bg-ink", text: "text-on-ink text-[15px] leading-[21px]" },
};
const TAIL = 20;

/** What the cat says. The words come one after the other, as if they were spoken. */
export function SpeechBubble({
  children: text,
  look = "card",
  tail = "50%",
  footer,
}: {
  children: string;
  look?: keyof typeof LOOKS;
  /** Where the point is, from the left. */
  tail?: number | "50%" | "none";
  footer?: ReactNode;
}) {
  const { box, tail: tailColor, text: words } = LOOKS[look];
  return (
    <View className={`rounded-[20px] ${box}`}>
      {tail === "none" ? null : (
        <View
          className={`absolute -bottom-2 rotate-45 rounded-br-[5px] ${tailColor}`}
          style={{ left: tail, width: TAIL, height: TAIL, marginLeft: -TAIL / 2 }}
        />
      )}
      <View
        key={text}
        accessible
        accessibilityLabel={text}
        accessibilityLiveRegion="polite"
        className="flex-row flex-wrap"
      >
        {text.split(" ").map((word, index) => (
          <Rise key={`${index} ${word}`} order={index * 0.6}>
            <Text maxFontSizeMultiplier={1.3} className={`font-headline ${words}`}>
              {`${word} `}
            </Text>
          </Rise>
        ))}
      </View>
      {/* The row of words is rounded down at times, and then its last word would wrap out of the bubble. */}
      <Text
        aria-hidden
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        className={`h-0 pr-1 font-headline opacity-0 ${words}`}
      >
        {`${text} `}
      </Text>
      {footer}
    </View>
  );
}
