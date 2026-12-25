import { Text, View } from "react-native";

import { TYPE } from "@/design";
import type { Currency } from "@/me";
import { COINS } from "@/ui";

const LOOKS = {
  label: { box: "py-1", text: TYPE.label },
  code: { box: "py-0.5", text: "font-code text-[11px] leading-4" },
};

/** What a task pays, such as +2 Mind. Without points it is only the name of the coin. */
export function CoinPill({
  currency,
  points,
  look = "label",
  capped = false,
}: {
  currency: Currency;
  points?: number;
  look?: keyof typeof LOOKS;
  /** Says that today's limit is why it pays nothing. */
  capped?: boolean;
}) {
  const { box, text } = LOOKS[look];
  const coin = COINS[currency];
  if (points === 0) {
    return (
      <View className={`shrink-0 rounded-full border border-line bg-sand px-2 ${box}`}>
        <Text className={`text-ink-soft ${text}`}>{capped ? "0 pts · Cap" : "0 pts"}</Text>
      </View>
    );
  }
  return (
    <View className={`shrink-0 rounded-full px-2 ${box} ${coin.soft}`}>
      <Text className={`${text} ${currency === "health" ? "text-good" : coin.text}`}>
        {points === undefined ? coin.label : `+${points} ${coin.label}`}
      </Text>
    </View>
  );
}

/** Stands where the reward goes on a task that has no screen yet. */
export function SoonPill() {
  return (
    <View className="shrink-0 rounded-full border border-line bg-sand px-2 py-1">
      <Text className={`text-ink-soft ${TYPE.label}`}>Soon</Text>
    </View>
  );
}
