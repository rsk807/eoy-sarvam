import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { HYDRATION_EVERY_HOURS, useAlertSettings } from "@/alert-settings";
import { ChoicePill } from "@/choice-pill";
import { CARD, Page, PageHeader, TYPE } from "@/design";
import { messageOf } from "@/me";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { WATER_REWARD } from "@/rewards";
import { ErrorText, Icon, Ring } from "@/ui";
import type { IconName } from "@/ui";
import { BOTTLE_ML, CUP_SIZES, litersText, useDrink, useWater, useWaterToday } from "@/water";
import { timeText } from "@/when";

const ROWS_SHOWN = 3;

function LogButton({
  title,
  icon,
  dark = false,
  busy,
  disabled,
  onPress,
}: {
  title: string;
  icon: IconName;
  dark?: boolean;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled }}
      disabled={disabled}
      hitSlop={2}
      onPress={onPress}
      className={`min-h-11 flex-1 flex-row items-center justify-center gap-1 rounded-full border px-2 py-2 active:opacity-70 ${dark ? "border-ink bg-ink" : "border-line bg-card"} ${disabled && !busy ? "opacity-50" : ""}`}
    >
      {busy ? (
        <ActivityIndicator size="small" color={dark ? "#FFFFFF" : "#0D9488"} />
      ) : (
        <Icon name={icon} size={16} color={dark ? "#FFFFFF" : "#0D9488"} />
      )}
      <Text className={`${dark ? "text-white" : "text-ink"} ${TYPE.label}`}>{title}</Text>
    </Pressable>
  );
}

function StepButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress}
      className="h-7 w-7 items-center justify-center rounded-full border border-line bg-card active:opacity-70"
    >
      <Icon name={icon} size={14} />
    </Pressable>
  );
}

function Progress({ water }: { water: Me["water"] }) {
  const cupMl = useWater((state) => state.cupMl);
  const { drunkMl, targetMl, targetGlasses } = useWaterToday(water.glasses);
  const { drink, isPending, error } = useDrink();
  const [last, setLast] = useState<"glass" | "bottle">("glass");
  const earned = Math.min(water.glasses, water.cap) * WATER_REWARD;
  const left = Math.max(0, water.cap - water.glasses);
  const log = (kind: typeof last) => {
    setLast(kind);
    drink(kind === "bottle" ? BOTTLE_ML : undefined);
  };
  return (
    <View className={`items-center gap-3 p-4 ${CARD}`}>
      <View className="p-[7px]">
        <Ring size={162} width={10} fill="#F7F6F2" progress={drunkMl / targetMl}>
          <Text className={`text-ink ${TYPE.headline}`} style={{ fontVariant: ["tabular-nums"] }}>
            {litersText(drunkMl)} / {litersText(targetMl)}
          </Text>
          <Text className={`text-ink-soft ${TYPE.note}`}>
            {water.glasses} of {targetGlasses} glasses
          </Text>
        </Ring>
      </View>
      <View className="rounded-full border border-health/20 bg-health-soft px-3 py-1">
        <Text accessibilityLiveRegion="polite" className={`text-center text-good ${TYPE.label}`}>
          +{earned} Health earned · {left} left today ({Math.min(water.glasses, water.cap)}/{water.cap} cap)
        </Text>
      </View>
      <View className="w-full flex-row gap-2">
        <LogButton
          title={`+1 Glass (${cupMl} ml)`}
          icon="glass-water"
          dark
          busy={isPending && last === "glass"}
          disabled={isPending}
          onPress={() => log("glass")}
        />
        <LogButton
          title={`+1 Bottle (${BOTTLE_ML} ml)`}
          icon="droplets"
          busy={isPending && last === "bottle"}
          disabled={isPending}
          onPress={() => log("bottle")}
        />
      </View>
      {error ? <ErrorText>{messageOf(error)}</ErrorText> : null}
    </View>
  );
}

function Goal({ glasses }: { glasses: number }) {
  const router = useRouter();
  const { cupMl, setCup } = useWater();
  const { targetMl, changeTarget } = useWaterToday(glasses);
  const hydration = useAlertSettings((state) => state.hydration);
  return (
    <View className={`gap-3 p-3 ${CARD}`}>
      <View className="gap-2">
        <View className="flex-row items-center justify-between gap-2">
          <Text className={`text-ink ${TYPE.title}`}>Daily Target</Text>
          <View className="flex-row items-center gap-1 rounded-full border border-line bg-sand p-1">
            <StepButton icon="minus" label="Decrease target" onPress={() => changeTarget(-1)} />
            <Text
              accessibilityLiveRegion="polite"
              className="px-2 font-code text-[12px] leading-4 tracking-[0.2px] text-ink"
            >
              {(targetMl / 1000).toFixed(1)} L
            </Text>
            <StepButton icon="plus" label="Increase target" onPress={() => changeTarget(1)} />
          </View>
        </View>
        <View className="flex-row gap-1" accessibilityRole="radiogroup" accessibilityLabel="Glass size">
          {CUP_SIZES.map((ml) => (
            <ChoicePill
              key={ml}
              label={`${ml} ml`}
              font="code"
              selected={cupMl === ml}
              idleText="text-ink-soft"
              onPress={() => setCup(ml)}
            />
          ))}
        </View>
      </View>
      <View className="flex-row items-center justify-between gap-2 border-t border-line pt-2">
        <View className="flex-1 flex-row items-center gap-2">
          <View className="h-8 w-8 items-center justify-center rounded-2xl bg-health-soft">
            <Icon name="bell-ring" size={18} color="#0D9488" />
          </View>
          <View className="flex-1">
            <Text className={`text-ink ${TYPE.title}`}>Hydration Alerts</Text>
            <Text className={`text-ink-soft ${TYPE.note}`}>
              {hydration ? `Every ${HYDRATION_EVERY_HOURS} hours` : "Off"}
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit hydration alerts"
          hitSlop={16}
          onPress={() => router.push("/settings/notifications")}
          className="flex-row items-center gap-1 active:opacity-70"
        >
          <Text className={`text-mind ${TYPE.label}`}>Edit</Text>
          <Icon name="arrow-right" size={12} color="#2F54EB" />
        </Pressable>
      </View>
    </View>
  );
}

function LogRow({ text, right, good }: { text: string; right?: string; good?: boolean }) {
  return (
    <View className="flex-row items-center justify-between border-t border-line py-2">
      <Text className="font-code-soft text-[13px] leading-[18px] text-ink">{text}</Text>
      {right ? (
        <Text
          className={`font-code text-[12px] leading-4 tracking-[0.2px] ${good ? "text-good" : "text-ink-soft"}`}
        >
          {right}
        </Text>
      ) : null}
    </View>
  );
}

function TodayLog({ water }: { water: Me["water"] }) {
  const { entries } = useWaterToday(water.glasses);
  const [all, setAll] = useState(false);
  /** Counted by the server, but logged before this phone kept the amounts. */
  const older = water.glasses - entries.length;
  return (
    <View className="rounded-[20px] border border-line bg-card px-3 py-2">
      <View className="flex-row items-center justify-between py-1">
        <Text accessibilityRole="header" className={`text-ink-soft ${TYPE.label}`}>
          {"Today's Log"}
        </Text>
        <Text className="font-code text-[11px] leading-4 text-good">
          {Math.min(water.glasses, water.cap)} / {water.cap} cap
        </Text>
      </View>
      {(all ? entries : entries.slice(0, ROWS_SHOWN)).map(({ key, ml, at, earned }) => (
        <LogRow
          key={key}
          text={`${timeText(new Date(at))} · ${ml} ml`}
          right={earned > 0 ? `+${earned} Health` : "Past the cap"}
          good={earned > 0}
        />
      ))}
      {older > 0 ? (
        <LogRow text={`${older} more ${older === 1 ? "glass" : "glasses"}, time unknown`} />
      ) : null}
      {water.glasses === 0 && entries.length === 0 ? (
        <LogRow text="Nothing yet. Log your first glass." />
      ) : null}
      {entries.length > ROWS_SHOWN ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => setAll(!all)}
          className="items-center border-t border-line py-2 active:opacity-70"
        >
          <Text className={`text-mind ${TYPE.label}`}>
            {all ? "Show less" : `Show all ${entries.length}`}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function WaterScreen() {
  return (
    <Page padding={16} gap={12}>
      <PageHeader
        size="small"
        title="Water & Hydration"
        right={
          <View className="rounded-full bg-health-soft px-2 py-1">
            <Text className={`text-good ${TYPE.label}`}>+{WATER_REWARD} Health / glass</Text>
          </View>
        }
      />
      <MeGate>
        {({ water }) => (
          <View className="flex-1 justify-between gap-3">
            <Progress water={water} />
            <Goal glasses={water.glasses} />
            <TodayLog water={water} />
          </View>
        )}
      </MeGate>
    </Page>
  );
}
