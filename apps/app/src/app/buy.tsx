import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";

import { BalanceChange } from "@/balance-change";
import { useBlockedApp, useFocusClock } from "@/blocked-app";
import { LogoTile, TYPE, useGoBack } from "@/design";
import { CURRENCIES, messageOf, useBuyTime, useMe } from "@/me";
import type { Currency, Me } from "@/me";
import { MeGate } from "@/me-gate";
import { SheetScreen } from "@/sheet";
import { Button, COINS, ErrorText, Icon, SafeArea } from "@/ui";

import twilight from "../../assets/alpine-twilight.jpg";

function CurrencyRow({
  currency,
  cost,
  balance,
  selected,
  onPress,
}: {
  currency: Currency;
  cost: number;
  balance: number;
  selected: boolean;
  onPress: () => void;
}) {
  const coin = COINS[currency];
  const enough = balance >= cost;
  // The thicker border takes a pixel from the padding, so the row keeps its size.
  const frame = selected ? "border-2 border-ink px-[15px] py-[11px]" : "border border-line px-4 py-3";
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`Pay ${cost} ${coin.label}. You have ${balance}.`}
      accessibilityState={{ checked: selected, disabled: !enough }}
      disabled={!enough}
      onPress={onPress}
      className={`flex-row items-center gap-3 rounded-[20px] bg-card ${frame} ${enough ? "" : "opacity-50"}`}
    >
      <View className={`h-9 w-9 items-center justify-center rounded-2xl ${coin.soft}`}>
        <Icon name={coin.icon} color={coin.color} />
      </View>
      <View className="flex-1">
        <Text className={`text-ink ${TYPE.title}`}>
          {coin.label} · {cost} {coin.label}
        </Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>
          You have {balance} {coin.label}
        </Text>
      </View>
      <View className={`rounded-full px-2 py-1 ${selected ? coin.soft : "bg-sand"}`}>
        {enough ? (
          <BalanceChange
            from={balance}
            to={balance - cost}
            {...(selected
              ? { text: coin.text, color: coin.color }
              : { text: "text-ink-soft", color: "#5A6070" })}
          />
        ) : (
          <Text className={`text-ink-soft ${TYPE.label}`}>{cost - balance} more</Text>
        )}
      </View>
    </Pressable>
  );
}

function BuyForm({ me }: { me: Me }) {
  const router = useRouter();
  const { name, target } = useBlockedApp();
  const buy = useBuyTime();
  const [minutes, setMinutes] = useState<5 | 10>(5);
  const costOf = (currency: Currency) => me.prices[currency] * (minutes / 5) * me.priceMultiplier;
  const [chosen, setChosen] = useState<Currency>();
  const affordable = CURRENCIES.filter((currency) => me.balances[currency] >= costOf(currency));
  const currency = chosen && affordable.includes(chosen) ? chosen : affordable[0];

  return (
    <>
      <View
        className="flex-row gap-1 rounded-full border border-line bg-sand p-1"
        accessibilityRole="radiogroup"
      >
        {([5, 10] as const).map((option) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked: minutes === option }}
            hitSlop={4}
            onPress={() => setMinutes(option)}
            className={`min-h-[40px] flex-1 items-center justify-center rounded-full ${minutes === option ? "bg-ink" : ""}`}
          >
            <Text className={`${minutes === option ? "text-white" : "text-ink-soft"} ${TYPE.labelLarge}`}>
              {option} min
            </Text>
          </Pressable>
        ))}
      </View>

      {me.priceMultiplier > 1 ? (
        <View className="rounded-2xl bg-mind-soft px-4 py-3">
          <Text className={`text-mind ${TYPE.note}`}>
            Your agent is working, so these prices are doubled. They drop when it finishes.
          </Text>
        </View>
      ) : null}

      <View className="gap-2" accessibilityRole="radiogroup">
        {CURRENCIES.map((option) => (
          <CurrencyRow
            key={option}
            currency={option}
            cost={costOf(option)}
            balance={me.balances[option]}
            selected={option === currency}
            onPress={() => setChosen(option)}
          />
        ))}
      </View>

      {buy.isError ? <ErrorText>{messageOf(buy.error)}</ErrorText> : null}
      <View className="pt-1">
        {currency ? (
          <Button
            title={`Unlock ${name ? `${name} ` : ""}for ${minutes} min`}
            icon="lock-open"
            busy={buy.isPending}
            onPress={() => {
              const cost = costOf(currency);
              const receipt = `${cost} ${COINS[currency].label} spent · ${minutes} min`;
              buy.mutate(
                { currency, minutes, expectedCost: cost },
                {
                  onSuccess: () => router.replace({ pathname: "/unlocked", params: { ...target, receipt } }),
                },
              );
            }}
          />
        ) : (
          <Button title="Earn coins first" onPress={() => router.replace("/quick-add")} />
        )}
      </View>
    </>
  );
}

/** The dimmed sky, with what is blocked right now at the top. */
function Backdrop() {
  const { name, guarded, guardedText } = useBlockedApp();
  const { data: me } = useMe();
  const clock = useFocusClock(me);
  const paused = name ? `${name} is paused` : `${guardedText} ${guarded === 1 ? "is" : "are"} paused`;
  return (
    <View className="absolute inset-0 bg-night">
      <StatusBar style="light" />
      <Image
        source={twilight}
        contentFit="cover"
        style={{ position: "absolute", inset: 0, opacity: 0.35 }}
        accessible={false}
      />
      <SafeArea edges={["top"]} className="items-center px-5">
        <View className="mt-6 flex-row items-center gap-2 rounded-full border border-ink-soft bg-night-card px-4 py-1 opacity-90">
          <LogoTile size={16} radius={4} />
          <Text className={`text-night-text ${TYPE.label}`} style={{ fontVariant: ["tabular-nums"] }}>
            {clock ? `${paused} · ${clock} focus` : paused}
          </Text>
        </View>
      </SafeArea>
    </View>
  );
}

export default function BuyScreen() {
  const close = useGoBack();
  const { height } = useWindowDimensions();
  return (
    <View className="flex-1">
      <Backdrop />
      <SheetScreen scrim="bg-transparent" onClose={close}>
        <View className="-mt-1 flex-row items-center justify-between">
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            Buy Time
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={6}
            onPress={close}
            className="h-9 w-9 items-center justify-center rounded-full border border-line bg-canvas active:opacity-70"
          >
            <Icon name="x" size={18} />
          </Pressable>
        </View>
        <ScrollView
          bounces={false}
          className="-mt-1"
          style={{ maxHeight: height * 0.7 }}
          contentContainerStyle={{ gap: 12, minHeight: 200 }}
        >
          <MeGate>{(me) => <BuyForm me={me} />}</MeGate>
        </ScrollView>
      </SheetScreen>
    </View>
  );
}
