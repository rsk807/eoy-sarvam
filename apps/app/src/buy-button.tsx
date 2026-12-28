import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { mixText } from "@/break-price";
import type { Currency } from "@/me";
import { COINS, Icon } from "@/ui";

export type Cost = { currency: Currency; amount: number };

export function Price({ currency, amount }: Cost) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Icon name={COINS[currency].icon} size={16} />
      <Text className="font-code text-[14px] leading-5 text-ink">{amount}</Text>
    </View>
  );
}

/** The cost as words, such as 1 Mind + 2 Health. */
export const useCostText = () => {
  const { t } = useTranslation();
  return (cost: Array<Cost>) =>
    mixText(cost.map(({ currency, amount }) => ({ amount, name: t(`coins.${currency}`) })));
};

/** Every button that leads to spending coins looks like this, and no other one does. */
export function BuyButton({
  title,
  cost = [],
  busy = false,
  onPress,
}: {
  title?: string;
  cost?: Array<Cost>;
  busy?: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const costText = useCostText();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title ?? t("common.buyFor", { price: costText(cost) })}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      className="rounded-[20px] bg-brand-deep"
    >
      {({ pressed }) => (
        // It stands on a darker edge, and a press pushes it down.
        <View
          className={`min-h-[54px] flex-row items-center justify-center gap-2.5 rounded-[20px] bg-brand px-4 py-2 ${pressed ? "mt-[5px]" : "mb-[5px]"}`}
        >
          {busy ? <ActivityIndicator colorClassName="accent-on-brand" /> : null}
          <Text className="font-headline text-[19px] leading-7 text-on-brand">
            {title ?? t("common.buy")}
          </Text>
          {cost.map(({ currency, amount }) => (
            <View key={currency} className="rounded-full bg-card px-2.5 py-1">
              <Price currency={currency} amount={amount} />
            </View>
          ))}
        </View>
      )}
    </Pressable>
  );
}
