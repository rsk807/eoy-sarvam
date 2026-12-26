import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";

import { useBlockedApp, useFocusClock } from "@/blocked-app";
import { LogoTile, RoundButton, TYPE, useGoBack } from "@/design";
import { BREAKS, CURRENCIES, costOf, messageOf, useBuyTime, useMe } from "@/me";
import type { BreakMinutes, Currency, Me } from "@/me";
import { MeGate } from "@/me-gate";
import { RollingNumber } from "@/motion";
import { SceneBackdrop } from "@/scene";
import { Segmented } from "@/segmented";
import { SheetScreen } from "@/sheet";
import { Button, COINS, ErrorText, Icon, SafeArea } from "@/ui";

const CHOICES = BREAKS.map((minutes) => ({ id: minutes, label: `${minutes} min` }));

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
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`Pay ${cost} ${coin.label}. You have ${balance}.`}
      accessibilityState={{ checked: selected, disabled: !enough }}
      disabled={!enough}
      onPress={onPress}
      className={`min-h-[68px] flex-row items-center gap-3 rounded-[20px] border-2 bg-card px-4 py-2 ${selected ? "border-ink" : "border-line"} ${enough ? "" : "opacity-50"}`}
    >
      <View className={`h-11 w-11 items-center justify-center rounded-2xl ${coin.soft}`}>
        <Icon name={coin.icon} color={coin.color} />
      </View>
      <View className="flex-1">
        <Text className="font-strong text-[15px] leading-[22px] text-ink">{coin.label}</Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>
          {enough ? `You have ${balance}` : `You have ${balance}, ${cost - balance} more needed`}
        </Text>
      </View>
      <RollingNumber value={cost} size={24} className={`font-code ${coin.text}`} />
    </Pressable>
  );
}

function BuyForm({ me }: { me: Me }) {
  const router = useRouter();
  const { name, target } = useBlockedApp();
  const buy = useBuyTime();
  const [minutes, setMinutes] = useState<BreakMinutes>(BREAKS[0]);
  const [chosen, setChosen] = useState<Currency>();
  const affordable = CURRENCIES.filter((option) => me.balances[option] >= costOf(me, option, minutes));
  const currency = chosen && affordable.includes(chosen) ? chosen : affordable[0];

  return (
    <>
      <Segmented label="Length of the break" options={CHOICES} value={minutes} onChange={setMinutes} />

      {me.priceMultiplier > 1 ? (
        <Text className={`text-ink-soft ${TYPE.note}`}>
          Double price while Claude works. It drops when the run is finished.
        </Text>
      ) : null}

      <View className="gap-2" accessibilityRole="radiogroup">
        {CURRENCIES.map((option) => (
          <CurrencyRow
            key={option}
            currency={option}
            cost={costOf(me, option, minutes)}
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
            busy={buy.isPending}
            onPress={() => {
              const cost = costOf(me, currency, minutes);
              const receipt = `${cost} ${COINS[currency].label} spent`;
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

/** What is blocked right now, at the top of the scene. */
function Backdrop() {
  const { name, guarded, guardedText } = useBlockedApp();
  const { data: me } = useMe();
  const clock = useFocusClock(me);
  const paused = name ? `${name} is paused` : `${guardedText} ${guarded === 1 ? "is" : "are"} paused`;
  return (
    <SceneBackdrop>
      <SafeArea edges={["top"]} className="items-center px-5">
        <View className="mt-6 flex-row items-center gap-2 rounded-full bg-card px-4 py-2">
          <LogoTile size={16} radius={4} />
          <Text className={`text-ink ${TYPE.label}`} style={{ fontVariant: ["tabular-nums"] }}>
            {clock ? `${paused}, ${clock} focused` : paused}
          </Text>
        </View>
      </SafeArea>
    </SceneBackdrop>
  );
}

export default function BuyScreen() {
  const close = useGoBack();
  const { height } = useWindowDimensions();
  return (
    <View className="flex-1">
      <Backdrop />
      <SheetScreen onClose={close}>
        <View className="flex-row items-center justify-between">
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            Buy time
          </Text>
          <RoundButton icon="x" label="Close" onPress={close} />
        </View>
        <ScrollView
          bounces={false}
          style={{ maxHeight: height * 0.7 }}
          contentContainerStyle={{ gap: 12, minHeight: 200 }}
        >
          <MeGate>{(me) => <BuyForm me={me} />}</MeGate>
        </ScrollView>
      </SheetScreen>
    </View>
  );
}
