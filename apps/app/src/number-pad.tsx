import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { TYPE } from "@/design";
import { Icon } from "@/ui";

const ROWS = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];

function Key({
  label,
  plain = false,
  onPress,
  children,
}: {
  label: string;
  /** Without a box, for the keys that are not numbers. */
  plain?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`h-[64px] flex-1 items-center justify-center rounded-[20px] ${plain ? "active:opacity-50" : "border border-line bg-card active:bg-sand"}`}
    >
      {children}
    </Pressable>
  );
}

function NumberKey({ digit, onDigit }: { digit: number; onDigit: (digit: number) => void }) {
  return (
    <Key label={String(digit)} onPress={() => onDigit(digit)}>
      <Text allowFontScaling={false} className="font-headline text-[26px] leading-[32px] text-ink">
        {digit}
      </Text>
    </Key>
  );
}

export function NumberPad({
  skipSeconds,
  onDigit,
  onDelete,
  onSkip,
}: {
  skipSeconds: number;
  onDigit: (digit: number) => void;
  onDelete: () => void;
  onSkip: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-2">
      {ROWS.map((row) => (
        <View key={row[0]} className="flex-row gap-2">
          {row.map((digit) => (
            <NumberKey key={digit} digit={digit} onDigit={onDigit} />
          ))}
        </View>
      ))}
      <View className="flex-row gap-2">
        <Key plain label={t("maths.skipLabel", { count: skipSeconds })} onPress={onSkip}>
          <Text className={`text-ink ${TYPE.title}`}>{t("common.skip")}</Text>
          <Text className={`text-ink-soft ${TYPE.label}`}>{`+${skipSeconds} ${t("units.sec")}`}</Text>
        </Key>
        <NumberKey digit={0} onDigit={onDigit} />
        <Key plain label={t("maths.delete")} onPress={onDelete}>
          <Icon name="delete" size={26} />
        </Key>
      </View>
    </View>
  );
}
