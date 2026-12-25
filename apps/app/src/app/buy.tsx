import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { CURRENCIES, messageOf, useBuyTime } from "@/me";
import type { Currency, Me } from "@/me";
import { MeGate } from "@/me-gate";
import { Button, COINS, ErrorText, Heading, Icon, IconTile, SafeArea } from "@/ui";

function BuyForm({ me }: { me: Me }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ app?: string; package?: string }>();
  const buy = useBuyTime();
  const [minutes, setMinutes] = useState<5 | 10>(5);
  const costOf = (currency: Currency) => me.prices[currency] * (minutes / 5) * me.priceMultiplier;
  const [chosen, setChosen] = useState<Currency>();
  const affordable = CURRENCIES.filter((currency) => me.balances[currency] >= costOf(currency));
  const currency = chosen && affordable.includes(chosen) ? chosen : affordable[0];

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 20, gap: 12 }}>
      <View className="flex-row items-center justify-between">
        <Heading>Buy time</Heading>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          className="h-11 w-11 items-center justify-center rounded-full bg-sand"
        >
          <Icon name="close" />
        </Pressable>
      </View>

      <View className="flex-row rounded-full bg-sand p-1" accessibilityRole="radiogroup">
        {([5, 10] as const).map((option) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked: minutes === option }}
            onPress={() => setMinutes(option)}
            className={`h-11 flex-1 items-center justify-center rounded-full ${minutes === option ? "bg-ink" : ""}`}
          >
            <Text className={`font-strong text-base ${minutes === option ? "text-white" : "text-ink-soft"}`}>
              {option} min
            </Text>
          </Pressable>
        ))}
      </View>

      {me.priceMultiplier > 1 ? (
        <View className="rounded-2xl bg-mind-soft p-3">
          <Text className="font-strong text-sm text-mind">
            Your agent is working, so these prices are doubled. They drop when it finishes.
          </Text>
        </View>
      ) : null}

      {CURRENCIES.map((option) => {
        const coin = COINS[option];
        const cost = costOf(option);
        const balance = me.balances[option];
        const enough = balance >= cost;
        const selected = option === currency;
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled: !enough }}
            disabled={!enough}
            onPress={() => setChosen(option)}
            className={`flex-row items-center gap-3 rounded-[20px] border-2 bg-card p-3 ${selected ? "border-ink" : "border-line"} ${enough ? "" : "opacity-50"}`}
          >
            <IconTile icon={coin.icon} color={coin.color} soft={coin.soft} />
            <View className="flex-1">
              <Text className="font-strong text-base text-ink">
                {cost} {coin.label}
              </Text>
              <Text className="font-body text-sm text-ink-soft">You have {balance}</Text>
            </View>
            {enough ? (
              <Text className={`font-code text-sm ${coin.text}`}>{balance - cost} left</Text>
            ) : (
              <Text className="font-strong text-sm text-ink-soft">{cost - balance} more</Text>
            )}
          </Pressable>
        );
      })}

      <View className="flex-1 justify-end gap-3 pt-4">
        {buy.isError ? <ErrorText>{messageOf(buy.error)}</ErrorText> : null}
        {currency ? (
          <Button
            title={`Unlock for ${minutes} min`}
            icon="lock-open"
            busy={buy.isPending}
            onPress={() =>
              buy.mutate(
                { currency, minutes, expectedCost: costOf(currency) },
                { onSuccess: () => router.replace({ pathname: "/unlocked", params }) },
              )
            }
          />
        ) : (
          <Button title="Earn coins first" onPress={() => router.replace("/tasks")} />
        )}
      </View>
    </ScrollView>
  );
}

export default function BuyScreen() {
  return (
    <SafeArea className="flex-1 bg-canvas">
      <MeGate>{(me) => <BuyForm me={me} />}</MeGate>
    </SafeArea>
  );
}
