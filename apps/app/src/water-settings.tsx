import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { Amount } from "@/amount";
import { TYPE } from "@/design";
import { TIMER_LIMITS } from "@/reminders";
import { Segmented } from "@/segmented";
import { useSettings } from "@/settings";
import { Icon } from "@/ui";
import { useAskGlassSize } from "@/water";
import { DEFAULT_GLASS_ML } from "@/water-goal";

const HOUR = 60;
const INTERVALS = [30, 45, 60, 90, 120];

/** 45 min, or 1.5 h. */
export const useIntervalText = () => {
  const { t } = useTranslation();
  return (minutes: number) =>
    minutes >= HOUR && minutes % 30 === 0
      ? `${minutes / HOUR} ${t("units.hour")}`
      : `${minutes} ${t("units.min")}`;
};

/** When water reminders come: at the same times each day, or some time after each glass. */
export function WaterTiming() {
  const { t } = useTranslation();
  const { waterTimer, setWaterTimer } = useSettings();
  const askGlassSize = useAskGlassSize();
  const intervalText = useIntervalText();
  const { on, minutes } = waterTimer;
  const choose = (mode: "times" | "timer") => {
    const timed = mode === "timer";
    if (timed !== on) {
      setWaterTimer({ on: timed, minutes });
    }
    if (timed) {
      askGlassSize();
    }
  };
  return (
    <View className="gap-3 px-4 pb-4">
      <Segmented
        label={t("reminders.waterTiming")}
        options={[
          { id: "times", label: t("reminders.setTimes") },
          { id: "timer", label: t("reminders.timer") },
        ]}
        value={on ? "timer" : "times"}
        onChange={choose}
      />
      {on ? (
        <>
          <Amount
            label={t("reminders.timerEvery")}
            unit={t("units.min")}
            options={INTERVALS.map((value) => ({ value, label: intervalText(value) }))}
            value={minutes}
            limits={TIMER_LIMITS}
            rangeText={t("reminders.timerRange", TIMER_LIMITS)}
            onChange={(value) => setWaterTimer({ on, minutes: value })}
          />
          <Text className={`text-ink-soft ${TYPE.note}`}>{t("reminders.timerNote")}</Text>
        </>
      ) : null}
    </View>
  );
}

export function GlassSizeRow() {
  const { t } = useTranslation();
  const router = useRouter();
  const glassMl = useSettings((settings) => settings.glassMl) ?? DEFAULT_GLASS_ML;
  const size = `${glassMl} ${t("units.ml")}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t("glass.size")}, ${size}`}
      onPress={() => router.navigate("/glass-size")}
      className="min-h-[52px] flex-row items-center gap-2 border-t border-line px-4 py-3 active:opacity-70"
    >
      <Text className={`flex-1 text-ink ${TYPE.body}`}>{t("glass.size")}</Text>
      <Text className={`text-ink-soft ${TYPE.body}`}>{size}</Text>
      <Icon name="arrow-right" color="ink-soft" />
    </Pressable>
  );
}
