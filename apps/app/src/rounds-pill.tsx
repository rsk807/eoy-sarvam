import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { TYPE } from "@/design";

/** Quiet and neutral, unlike a Tag. */
export function QuietPill({ label }: { label: string }) {
  return (
    <View className="shrink-0 rounded-full bg-sand px-3 py-1.5">
      <Text className={`text-ink ${TYPE.note}`} style={{ fontVariant: ["tabular-nums"] }}>
        {label}
      </Text>
    </View>
  );
}

export function RoundsPill({ left, limit }: { left: number; limit: number }) {
  const { t } = useTranslation();
  return <QuietPill label={t("common.leftToday", { left, limit })} />;
}
