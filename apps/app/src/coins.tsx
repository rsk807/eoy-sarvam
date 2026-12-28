import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
  const { box, text } = LOOKS[look];
  const coin = COINS[currency];
  const label = t(`coins.${currency}`);
  if (points === 0) {
    return (
      <View className={`shrink-0 rounded-full border border-line bg-sand px-2 ${box}`}>
        <Text className={`text-ink-soft ${text}`}>{t(capped ? "coins.capped" : "coins.none")}</Text>
      </View>
    );
  }
  return (
    <View className={`shrink-0 rounded-full px-2 ${box} ${coin.soft}`}>
      <Text className={`${text} ${currency === "health" ? "text-good" : coin.text}`}>
        {points === undefined ? label : `+${points} ${label}`}
      </Text>
    </View>
  );
}

/** What a task pays as plain text, in the colour of its coin. */
export function CoinText({
  currency,
  points,
  capped = false,
}: Pick<Parameters<typeof CoinPill>[0], "currency" | "points" | "capped">) {
  const { t } = useTranslation();
  const label = t(`coins.${currency}`);
  return points === 0 ? (
    <QuietText>{t(capped ? "coins.capped" : "coins.none")}</QuietText>
  ) : (
    <Text className={`text-center ${COINS[currency].text} ${TYPE.label}`}>
      {points === undefined ? label : `+${points} ${label}`}
    </Text>
  );
}

/** Stands where the reward goes on a task that pays nothing right now. */
export function QuietText({ children }: { children: string }) {
  return <Text className={`text-center text-ink-soft ${TYPE.label}`}>{children}</Text>;
}
