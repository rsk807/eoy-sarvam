import { Text, View } from "react-native";

import { TYPE } from "@/design";

const TONES = {
  mind: { box: "bg-mind-soft", text: "text-mind" },
  plain: { box: "border border-line bg-card", text: "text-ink" },
  strength: { box: "border border-[#D97706] bg-strength-soft", text: "text-strength" },
  muted: { box: "bg-sand", text: "text-ink-soft" },
  good: { box: "bg-health-soft", text: "text-good" },
};

/** A small rounded label, such as "Today's Pick". */
export function Tag({
  label,
  tone,
  code = false,
}: {
  label: string;
  tone: keyof typeof TONES;
  code?: boolean;
}) {
  const { box, text } = TONES[tone];
  return (
    <View className={`shrink-0 rounded-full px-3 py-1 ${box}`}>
      <Text
        numberOfLines={1}
        className={`${text} ${code ? "font-code text-[12px] leading-4" : TYPE.label}`}
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {label}
      </Text>
    </View>
  );
}
