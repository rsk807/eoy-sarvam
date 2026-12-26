import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import { CoinPill } from "@/coins";
import { CARD, RoundButton, TYPE, useGoBack } from "@/design";
import { LEVELS, NO_ROUNDS, limitText, spoken, timeWithUnit, useMaths } from "@/maths";
import type { LevelInfo } from "@/maths";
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
  const { label, example } = LEVELS[level];
  const bestText = best === null ? "No time yet" : `Best ${timeWithUnit(best)}`;
  return (
    <Rise order={order}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, such as ${spoken(example)}. Pays ${coins} Mind, or ${fastCoins} in under ${fastSeconds} seconds. ${bestText}`}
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
        <View className="items-end gap-2">
          <CoinPill currency="mind" points={coins} />
          <Text className={`text-ink-soft ${TYPE.note}`}>
            +{fastCoins} under {limitText(fastSeconds)}
          </Text>
        </View>
      </Pressable>
    </Rise>
  );
}

export default function MathsScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const maths = useMaths();
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between px-5 py-3">
        <RoundButton icon="arrow-left" label="Back" onPress={goBack} />
        {maths.data ? <RoundsPill {...maths.data.rounds} /> : null}
      </View>
      <QueryGate query={maths}>
        {({ rounds, problems, levels }) => (
          <ScrollView
            contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 }}
          >
            <View className="gap-1 pb-3">
              <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
                Quick maths
              </Text>
              <Text className={`text-ink-soft ${TYPE.body}`}>
                {rounds.left > 0 ? `Solve ${problems}. Be fast, earn more.` : NO_ROUNDS}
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
