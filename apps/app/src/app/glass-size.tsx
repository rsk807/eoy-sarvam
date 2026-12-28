import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Amount } from "@/amount";
import { TYPE, useGoBack } from "@/design";
import { useSettings } from "@/settings";
import { SheetScreen } from "@/sheet";
import { Button } from "@/ui";
import { DEFAULT_GLASS_ML, GLASS_LIMITS, GLASS_SIZES, waterGoal } from "@/water-goal";

export default function GlassSizeScreen() {
  const { t } = useTranslation();
  const close = useGoBack();
  const { gym, glassMl, waterLiters, setGlassMl, skipGlassSize } = useSettings();
  const [size, setSize] = useState(glassMl ?? DEFAULT_GLASS_ML);
  const { liters, glasses } = waterGoal(gym?.weight, size, waterLiters);

  // Closing it in any way counts as skipping, so it is never asked twice.
  useEffect(() => skipGlassSize, [skipGlassSize]);

  const save = () => {
    setGlassMl(size);
    close();
  };

  return (
    <SheetScreen onClose={close}>
      <View className="gap-1">
        <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
          {t("glass.title")}
        </Text>
        <Text accessibilityLiveRegion="polite" className={`text-ink-soft ${TYPE.body}`}>
          {t("glass.perDay", { count: glasses, liters })}
        </Text>
      </View>
      <Amount
        label={t("glass.mine")}
        unit={t("units.ml")}
        options={GLASS_SIZES.map((value) => ({ value, label: `${value} ${t("units.ml")}` }))}
        value={size}
        limits={GLASS_LIMITS}
        rangeText={t("glass.range", GLASS_LIMITS)}
        onChange={setSize}
      />
      <View className="gap-2">
        <Button title={t("glass.save")} onPress={save} />
        <Button title={t("glass.later")} kind="quiet" onPress={close} />
      </View>
    </SheetScreen>
  );
}
