import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
  const coin = COINS[currency];
  const label = t(`coins.${currency}`);
  const enough = balance >= cost;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={t("blocking.pay", { cost, coin: label, balance })}
      accessibilityState={{ checked: selected, disabled: !enough }}
      disabled={!enough}
      onPress={onPress}
      className={`min-h-[68px] flex-row items-center gap-3 rounded-[20px] border-2 bg-card px-4 py-2 ${selected ? "border-ink" : "border-line"} ${enough ? "" : "opacity-50"}`}
    >
      <View className={`h-11 w-11 items-center justify-center rounded-2xl ${coin.soft}`}>
        <Icon name={coin.icon} color={coin.color} />
      </View>
      <View className="flex-1">
        <Text className="font-strong text-[15px] leading-[22px] text-ink">{label}</Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>
          {enough
            ? t("blocking.have", { balance })
            : t("blocking.needMore", { balance, missing: cost - balance })}
        </Text>
      </View>
      <RollingNumber value={cost} size={24} className={`font-code ${coin.text}`} />
    </Pressable>
  );
}

function BuyForm({ me }: { me: Me }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { name, target } = useBlockedApp();
  const buy = useBuyTime();
  const [minutes, setMinutes] = useState<BreakMinutes>(BREAKS[0]);
  const [chosen, setChosen] = useState<Currency>();
  const affordable = CURRENCIES.filter((option) => me.balances[option] >= costOf(me, option, minutes));
  const currency = chosen && affordable.includes(chosen) ? chosen : affordable[0];

  const choices = BREAKS.map((id) => ({ id, label: `${id} ${t("units.min")}` }));

  return (
    <>
      <Segmented label={t("blocking.breakLength")} options={choices} value={minutes} onChange={setMinutes} />

      {me.priceMultiplier > 1 ? (
        <Text className={`text-ink-soft ${TYPE.note}`}>{t("blocking.doublePrice")}</Text>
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

      {buy.isError ? <ErrorText>{messageOf(buy.error, t)}</ErrorText> : null}
      <View className="pt-1">
        {currency ? (
          <Button
            title={
              name ? t("blocking.unlockApp", { app: name, minutes }) : t("blocking.unlockAll", { minutes })
            }
            busy={buy.isPending}
            onPress={() => {
              const cost = costOf(me, currency, minutes);
              const receipt = t("blocking.spent", { cost, coin: t(`coins.${currency}`) });
              buy.mutate(
                { currency, minutes, expectedCost: cost },
                {
                  onSuccess: () => router.replace({ pathname: "/unlocked", params: { ...target, receipt } }),
                },
              );
            }}
          />
        ) : (
          <Button title={t("blocking.earnFirst")} onPress={() => router.replace("/quick-add")} />
        )}
      </View>
    </>
  );
}

/** What is blocked right now, at the top of the scene. */
function Backdrop() {
  const { t } = useTranslation();
  const { pausedText } = useBlockedApp();
  const { data: me } = useMe();
  const clock = useFocusClock(me);
  return (
    <SceneBackdrop>
      <SafeArea edges={["top"]} className="items-center px-5">
        <View className="mt-6 flex-row items-center gap-2 rounded-full bg-card px-4 py-2">
          <LogoTile size={16} radius={4} />
          <Text className={`shrink text-ink ${TYPE.label}`} style={{ fontVariant: ["tabular-nums"] }}>
            {clock ? t("blocking.focused", { paused: pausedText, time: clock }) : pausedText}
          </Text>
        </View>
      </SafeArea>
    </SceneBackdrop>
  );
}

export default function BuyScreen() {
  const { t } = useTranslation();
  const close = useGoBack();
  const { height } = useWindowDimensions();
  return (
    <View className="flex-1">
      <Backdrop />
      <SheetScreen onClose={close}>
        <View className="flex-row items-center justify-between">
          <Text accessibilityRole="header" className={`flex-1 text-ink ${TYPE.headline}`}>
            {t("blocking.buyTime")}
          </Text>
          <RoundButton icon="x" label={t("common.close")} onPress={close} />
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
