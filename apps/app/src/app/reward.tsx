import { useLocalSearchParams, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { BalanceChange } from "@/balance-change";
import { TYPE } from "@/design";
import { CURRENCIES, useMe } from "@/me";
import type { Currency } from "@/me";
import { SCORE_PER_COIN } from "@/mock/stats";
import { ResultPage } from "@/result-page";
import { RewardBurst } from "@/reward-burst";
import { countdownText } from "@/time";
import { Button, COINS } from "@/ui";

const enter = (order: number) => FadeInDown.delay(150 + order * 90).duration(300);

function SummaryRow({
  label,
  value,
  color = "text-ink",
  last = false,
}: {
  label: string;
  value: ReactNode;
  color?: string;
  last?: boolean;
}) {
  return (
    <View
      accessible
      className={`flex-row items-center justify-between py-2 ${last ? "" : "border-b border-line"}`}
    >
      <Text className={`text-ink-soft ${TYPE.note}`}>{label}</Text>
      {typeof value === "string" ? (
        <Text className={`${color} ${TYPE.label}`} style={{ fontVariant: ["tabular-nums"] }}>
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  );
}

function Summary({
  currency,
  amount,
  paid,
  seconds,
}: {
  currency: Currency;
  amount: number;
  paid: boolean;
  seconds: number;
}) {
  const { data: me } = useMe();
  if (!me) {
    return null;
  }
  const balance = me.balances[currency];
  return (
    <View className="w-full rounded-[20px] border border-line bg-card px-4 py-2">
      {seconds > 0 ? <SummaryRow label="Workout Time" value={countdownText(seconds)} /> : null}
      <SummaryRow
        label={`${COINS[currency].label} Balance`}
        value={paid ? <BalanceChange from={Math.max(0, balance - amount)} to={balance} /> : String(balance)}
      />
      <SummaryRow
        label="Focus Streak"
        value={`${me.streak} ${me.streak === 1 ? "day" : "days"}`}
        last={!paid}
      />
      {paid ? (
        <SummaryRow
          label="Leaderboard Score"
          value={`+${amount * SCORE_PER_COIN} pts`}
          color="text-good"
          last
        />
      ) : null}
    </View>
  );
}

export default function RewardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    title?: string;
    currency?: string;
    amount?: string;
    paid?: string;
    seconds?: string;
  }>();
  const currency = CURRENCIES.find((known) => known === params.currency);
  const amount = Math.max(0, Math.floor(Number(params.amount) || 0));
  const paid = params.paid === "1";
  const seconds = Math.max(0, Math.floor(Number(params.seconds) || 0));
  const coin = currency ? COINS[currency] : undefined;
  const reward = currency && amount > 0 ? { currency, amount, paid, seconds } : undefined;

  return (
    <ResultPage
      padding={24}
      status={
        <View className="rounded-full bg-health-soft px-3 py-1">
          <Text className={`text-good ${TYPE.label}`}>
            {currency === "strength" ? "Workout Verified" : "Task Verified"}
          </Text>
        </View>
      }
      footer={
        paid ? (
          <>
            <Button title="Buy 5 min Unlock" icon="lock-open" onPress={() => router.navigate("/buy")} />
            <Button title="Back to Dashboard" kind="secondary" onPress={() => router.replace("/")} />
          </>
        ) : (
          <>
            <Button title="Back to Dashboard" onPress={() => router.replace("/")} />
            <Button title="Do Another Task" kind="secondary" onPress={() => router.replace("/tasks")} />
          </>
        )
      }
    >
      <View className="w-full items-center gap-4">
        <RewardBurst
          icon={coin?.icon ?? "trophy"}
          color={coin?.color ?? "#111318"}
          soft={coin?.soft ?? "bg-sand"}
        />
        <Animated.View entering={enter(0)} className="items-center gap-1">
          {reward ? (
            <Text className={`font-headline text-[44px] leading-[50px] ${COINS[reward.currency].text}`}>
              +{amount} {COINS[reward.currency].label}
            </Text>
          ) : null}
          <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headline}`}>
            {params.title ?? "Great work"}
          </Text>
        </Animated.View>
        {reward ? (
          <Animated.View entering={enter(1)} className="w-full gap-3">
            <Summary {...reward} />
            {paid ? null : (
              <Text className={`text-center text-ink-soft ${TYPE.note}`}>
                Not in your wallet yet. This task is not connected to the server.
              </Text>
            )}
          </Animated.View>
        ) : null}
      </View>
    </ResultPage>
  );
}
