import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";

import { CoinPill } from "@/coins";
import { BackButton, CARD, TYPE, useGoBack } from "@/design";
import { LEVELS, limitText, spoken, timeWithUnit, useMaths } from "@/maths";
import type { LevelInfo } from "@/maths";
import { useReward } from "@/me";
import { QueryGate } from "@/me-gate";
import { Rise } from "@/motion";
import { RoundsPill } from "@/rounds-pill";
import { SafeArea } from "@/ui";

function LevelCard({
  info: { level, coins, fastCoins, fastSeconds, best },
  order,
  disabled,
  onPress,
}: {
  info: LevelInfo;
  order: number;
  disabled: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const reward = useReward();
  const label = t(`maths.${level}`);
  const example = LEVELS[level];
  const bestText = best === null ? t("maths.noTime") : t("maths.best", { time: timeWithUnit(best, t) });
  return (
    <Rise order={order}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("maths.levelLabel", {
          level: label,
          example: spoken(example, t),
          points: reward(coins),
          coin: t("coins.mind"),
          fastPoints: reward(fastCoins),
          seconds: fastSeconds,
          best: bestText,
        })}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        className={`flex-row justify-between gap-3 p-4 active:opacity-70 ${CARD} ${disabled ? "opacity-50" : ""}`}
      >
        <View className="shrink gap-1">
          <Text className="font-title text-[18px] leading-6 text-ink">{label}</Text>
          <Text className="font-headline text-[26px] leading-[32px] text-ink">{example}</Text>
          <Text className={`pt-1 text-ink-soft ${TYPE.note}`}>{bestText}</Text>
        </View>
        <View className="max-w-[50%] items-end gap-2">
          <CoinPill currency="mind" points={reward(coins)} />
          <Text className={`text-right text-ink-soft ${TYPE.note}`}>
            {t("maths.under", { points: reward(fastCoins), limit: limitText(fastSeconds, t) })}
          </Text>
        </View>
      </Pressable>
    </Rise>
  );
}

export default function MathsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const goBack = useGoBack();
  const maths = useMaths();
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between px-5 py-3">
        <BackButton onPress={goBack} />
        {maths.data ? <RoundsPill {...maths.data.rounds} /> : null}
      </View>
      <QueryGate query={maths}>
        {({ rounds, problems, levels }) => (
          <ScrollView
            contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 }}
          >
            <View className="gap-1 pb-3">
              <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
                {t("maths.title")}
              </Text>
              <Text className={`text-ink-soft ${TYPE.body}`}>
                {rounds.left > 0 ? t("maths.intro", { problems }) : t("maths.noRounds")}
              </Text>
            </View>
            {levels.map((info, index) => (
              <LevelCard
                key={info.level}
                info={info}
                order={index}
                disabled={rounds.left === 0}
                onPress={() => router.push({ pathname: "/maths/play", params: { level: info.level } })}
              />
            ))}
          </ScrollView>
        )}
      </QueryGate>
    </SafeArea>
  );
}
