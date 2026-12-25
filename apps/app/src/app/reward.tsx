import { useLocalSearchParams, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";

import { BalanceChange } from "@/balance-change";
import { TYPE } from "@/design";
import { CURRENCIES, useMe } from "@/me";
import type { Currency } from "@/me";
import { SCORE_PER_COIN } from "@/mock/stats";
import { ResultPage } from "@/result-page";
import { TrophyArt } from "@/trophy-art";
import { Button, COINS } from "@/ui";

const PILLS: Record<Currency, string> = {
  mind: "border-mind bg-mind-soft",
  health: "border-health bg-health-soft",
  strength: "border-[#D97706] bg-strength-soft",
  charisma: "border-charisma bg-charisma-soft",
};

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

function Summary({ currency, amount, paid }: { currency: Currency; amount: number; paid: boolean }) {
  const { data: me } = useMe();
  if (!me) {
    return null;
  }
  const balance = me.balances[currency];
  return (
    <View className="w-full rounded-[20px] border border-line bg-card px-4 py-2">
      <SummaryRow
        label={`${COINS[currency].label} Balance`}
        value={paid ? <BalanceChange from={Math.max(0, balance - amount)} to={balance} /> : String(balance)}
      />
      <SummaryRow label="Focus Streak" value={`${me.streak} ${me.streak === 1 ? "day" : "days"}`} />
      <SummaryRow
        label="Leaderboard Score"
        value={paid ? `+${amount * SCORE_PER_COIN} pts` : "Not counted yet"}
        color={paid ? "text-good" : "text-ink-soft"}
        last
      />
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
  }>();
  const currency = CURRENCIES.find((known) => known === params.currency);
  const amount = Math.max(0, Math.floor(Number(params.amount) || 0));
  const paid = params.paid === "1";
  const reward = currency && amount > 0 ? { currency, amount, paid } : undefined;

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
        <>
          <Button title="Buy 5 min Unlock" icon="lock-open" onPress={() => router.push("/buy")} />
          <Button title="Back to Dashboard" kind="secondary" onPress={() => router.replace("/")} />
        </>
      }
    >
      <View className="w-full items-center gap-3">
        <Animated.View entering={ZoomIn.duration(400)}>
          <TrophyArt size={144} />
        </Animated.View>
        {reward ? (
          <Animated.View entering={enter(0)}>
            <View className={`rounded-full border px-5 py-1 ${PILLS[reward.currency]}`}>
              <Text className={`${COINS[reward.currency].text} ${TYPE.headline}`}>
                +{amount} {COINS[reward.currency].label}
              </Text>
            </View>
          </Animated.View>
        ) : null}
        <Animated.View entering={enter(1)} className="gap-1">
          <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
            {params.title ?? "Great work"}
          </Text>
          {reward && !paid ? (
            <Text className={`max-w-[310px] text-center text-ink-soft ${TYPE.note}`}>
              These coins are not added to your wallet yet, because this check does not run on the server.
            </Text>
          ) : null}
        </Animated.View>
        {reward ? (
          <Animated.View entering={enter(2)} className="w-full">
            <Summary {...reward} />
          </Animated.View>
        ) : null}
      </View>
    </ResultPage>
  );
}
