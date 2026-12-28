import { Text, View } from "react-native";

import { Rise } from "@/motion";

const LOOKS = {
  card: { box: "bg-card", text: "text-ink" },
  /** Stands out on a dimmed screen. */
  ink: { box: "bg-ink", text: "text-on-ink" },
};
const TAIL = 20;

/** What the cat says. The words come one after the other, as if they were spoken, or all at once when it is `whole`. */
export function SpeechBubble({
  children: text,
  look = "card",
  tail = "50%",
  whole = false,
}: {
  children: string;
  look?: keyof typeof LOOKS;
  /** Where the point is, from the left. */
  tail?: number | "50%";
  /** For a bubble that moves while its words change. Words that are still arriving would sometimes stay away. */
  whole?: boolean;
}) {
  const { box, text: color } = LOOKS[look];
  return (
    <View
      accessible
      accessibilityLabel={text}
      accessibilityLiveRegion="polite"
      className={`rounded-[22px] px-5 py-4 ${box}`}
    >
      <View
        className={`absolute -bottom-2 rotate-45 rounded-br-[5px] ${box}`}
        style={{ left: tail, width: TAIL, height: TAIL, marginLeft: -TAIL / 2 }}
      />
      {whole ? (
        <Text maxFontSizeMultiplier={1.3} className={`font-headline text-[17px] leading-[24px] ${color}`}>
          {text}
        </Text>
      ) : (
        <View key={text} className="flex-row flex-wrap">
          {text.split(" ").map((word, index) => (
            <Rise key={`${index} ${word}`} order={index * 0.6}>
              <Text
                maxFontSizeMultiplier={1.3}
                className={`font-headline text-[19px] leading-[28px] ${color}`}
              >
                {`${word} `}
              </Text>
            </Rise>
          ))}
        </View>
      )}
    </View>
  );
}
