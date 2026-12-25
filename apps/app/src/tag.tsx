import { Text, View } from "react-native";

import { TYPE } from "@/design";

const TONES = {
  mind: { box: "bg-mind-soft", text: "text-mind" },
  plain: { box: "border border-line bg-card", text: "text-ink" },
  good: { box: "bg-health-soft", text: "text-good" },
};

/** A small rounded label, such as "+2 Mind". */
export function Tag({ label, tone }: { label: string; tone: keyof typeof TONES }) {
  const { box, text } = TONES[tone];
  return (
    <View className={`shrink-0 rounded-full px-3 py-1 ${box}`}>
      <Text numberOfLines={1} className={`${text} ${TYPE.label}`} style={{ fontVariant: ["tabular-nums"] }}>
        {label}
      </Text>
    </View>
  );
}
