import { Text, View } from "react-native";

import type { ColorName } from "@/colors";
import { Icon } from "@/ui";

export const TABULAR = { fontVariant: ["tabular-nums" as const] };

/** PA for priya_ai, and the first two characters of a name with one part. */
export const initialsOf = (username: string) => {
  const [first = "", second = ""] = username.split("_").filter(Boolean);
  return (second ? first.slice(0, 1) + second.slice(0, 1) : username.slice(0, 2)).toUpperCase();
};

export function Flame({ streak, color = "strength" }: { streak: number; color?: ColorName }) {
  return (
    <View className="flex-row items-center gap-1">
      <Icon name="flame" size={16} color={color} />
      <Text
        className={`font-code text-[13px] leading-[18px] ${color === "on-ink" ? "text-on-ink" : "text-ink"}`}
        style={TABULAR}
      >
        {streak}
      </Text>
    </View>
  );
}
