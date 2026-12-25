import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { getSecondsLeft, lockNow, openApp } from "@/blocker";
import { TYPE } from "@/design";
import { CURRENCIES, useMe } from "@/me";
import type { Me } from "@/me";
import { ResultPage } from "@/result-page";
import { countdownText, useEverySecond } from "@/time";
import { Button, COINS, Ring } from "@/ui";

function WalletStrip({ balances }: { balances: Me["balances"] }) {
  return (
    <View className="w-full flex-row gap-1 rounded-[20px] border border-line bg-card px-3 py-2">
      {CURRENCIES.map((currency) => (
        <View key={currency} accessible className="flex-1 items-center">
          <Text className={`${COINS[currency].text} ${TYPE.label}`}>{balances[currency]}</Text>
          <Text numberOfLines={1} className={`text-ink-soft ${TYPE.label}`}>
            {COINS[currency].label}
          </Text>
        </View>
      ))}
    </View>
  );
}

export default function UnlockedScreen() {
  const router = useRouter();
  const {
    app,
    package: id,
    receipt,
  } = useLocalSearchParams<{ app?: string; package?: string; receipt?: string }>();
  const { data: me } = useMe();
  const [total] = useState(getSecondsLeft);
  const secondsLeft = useEverySecond(getSecondsLeft);
  const over = secondsLeft <= 0;

  return (
    <ResultPage
      status={
        <>
          <View
            className={`flex-row items-center gap-2 rounded-full border px-4 py-2 ${over ? "border-line bg-sand" : "border-health bg-health-soft"}`}
          >
            <View className={`h-2 w-2 rounded-full ${over ? "bg-ink-soft" : "bg-health"}`} />
            <Text className={`${over ? "text-ink-soft" : "text-good"} ${TYPE.label}`}>
              {over ? "Blocked again" : `${app ?? "Apps"} unlocked`}
            </Text>
          </View>
          {receipt ? (
            <View className="rounded-full border border-line bg-card px-3 py-1">
              <Text className={`text-ink-soft ${TYPE.label}`}>{receipt}</Text>
            </View>
          ) : null}
        </>
      }
      footer={
        <>
          <Button title="Return to Dashboard" icon="house" onPress={() => router.replace("/")} />
          {over ? null : (
            <Button
              title="Lock Now Early"
              icon="lock"
              kind="secondary"
              onPress={async () => {
                await lockNow();
                router.replace("/");
              }}
            />
          )}
          {app && id && !over ? (
            <Button title={`Open ${app}`} kind="quiet" onPress={() => openApp(id)} />
          ) : null}
        </>
      }
    >
      <View className="w-full items-center gap-5">
        <View className="p-2.5">
          <Ring
            size={200}
            width={12}
            progress={total > 0 ? secondsLeft / total : 0}
            colors={["#2F54EB", "#0D9488"]}
          >
            <Text className={`text-ink ${TYPE.headlineLarge}`} style={{ fontVariant: ["tabular-nums"] }}>
              {countdownText(secondsLeft)}
            </Text>
            <Text className={`pt-1 text-ink-soft ${TYPE.note}`}>remaining</Text>
          </Ring>
        </View>
        <View className="max-w-[290px] items-center gap-1">
          <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headline}`}>
            {over ? "Time's up" : "Enjoy your break"}
          </Text>
          <Text className={`text-center text-ink-soft ${TYPE.body}`}>
            {over
              ? "Your apps are blocked again."
              : "Locks automatically when time runs out. Time runs only in blocked apps."}
          </Text>
        </View>
        {me ? <WalletStrip balances={me.balances} /> : null}
      </View>
    </ResultPage>
  );
}
