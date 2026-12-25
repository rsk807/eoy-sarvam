import { Text, View } from "react-native";

import { CURRENCIES } from "@/me";
import type { Me } from "@/me";
import { COINS, Icon } from "@/ui";

export function CoinGrid({ balances }: { balances: Me["balances"] }) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {CURRENCIES.map((currency) => {
        const coin = COINS[currency];
        return (
          <View
            key={currency}
            accessible
            accessibilityLabel={`${balances[currency]} ${coin.label}`}
            className={`min-w-[45%] flex-1 flex-row items-center gap-3 rounded-2xl p-3 ${coin.soft}`}
          >
            <Icon name={coin.icon} color={coin.color} />
            <View>
              <Text className="font-code text-lg leading-6 text-ink">{balances[currency]}</Text>
              <Text className={`font-strong text-xs ${coin.text}`}>{coin.label}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
