import { useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { getSecondsLeft } from "@/blocker";
import { CoinPill } from "@/coins";
import { TYPE, useGoBack } from "@/design";
import { messageOf, useMe } from "@/me";
import type { Currency } from "@/me";
import { CALL_REWARD, GYM_REWARD, READING_REWARD, SKILL_REWARD, TODO_MAX_REWARD } from "@/rewards";
import { APPS, useSettings } from "@/settings";
import { SheetScreen } from "@/sheet";
import { useEverySecond } from "@/time";
import { COINS, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";
import { litersText, useDrink, useWaterToday } from "@/water";

const ACTIONS: Array<{ title: string; icon: IconName; currency: Currency; points: number; to: Href }> = [
  { title: "Read a Chapter", icon: "book-open", currency: "mind", points: READING_REWARD, to: "/read" },
  { title: "2-min Skill Quiz", icon: "graduation-cap", currency: "mind", points: SKILL_REWARD, to: "/skill" },
  { title: "Start Gym Timer", icon: "dumbbell", currency: "strength", points: GYM_REWARD, to: "/gym" },
  { title: "Call Family", icon: "phone", currency: "charisma", points: CALL_REWARD, to: "/call" },
];

function Tile({
  title,
  icon,
  color,
  soft,
  pill,
  dark = false,
  busy = false,
  filled = false,
  onPress,
}: {
  title: string;
  icon: IconName;
  color: string;
  soft: string;
  pill: ReactNode;
  dark?: boolean;
  busy?: boolean;
  filled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      className={`min-w-[45%] flex-1 justify-between gap-3 rounded-[20px] p-3 active:opacity-70 ${dark ? "bg-ink" : "border border-line bg-canvas"} ${busy ? "opacity-50" : ""}`}
    >
      <View className="flex-row items-center justify-between">
        <View className={`h-9 w-9 items-center justify-center rounded-2xl ${soft}`}>
          <Icon name={icon} color={color} filled={filled} />
        </View>
        {pill}
      </View>
      <Text numberOfLines={1} className={`${dark ? "text-white" : "text-ink"} ${TYPE.title}`}>
        {title}
      </Text>
    </Pressable>
  );
}

function WaterTile({ water: { drink, isPending } }: { water: ReturnType<typeof useDrink> }) {
  const { data: me } = useMe();
  const { entries, drunkMl } = useWaterToday(me?.water.glasses ?? 0);
  const [before] = useState(entries.length);
  const earns = me === undefined || me.water.glasses < me.water.cap;
  return (
    <Tile
      title={entries.length > before ? `Added · ${litersText(drunkMl)}` : "+1 Glass Water"}
      icon="droplet"
      color={COINS.health.color}
      soft={COINS.health.soft}
      filled
      busy={isPending}
      pill={<CoinPill currency="health" points={earns ? 1 : 0} />}
      onPress={() => drink()}
    />
  );
}

function ShieldTile({ onPress }: { onPress: () => void }) {
  const unguarded = useSettings((settings) => settings.unguarded);
  const unlocked = useEverySecond(getSecondsLeft) > 0;
  const off = APPS.every(({ id }) => unguarded.includes(id));
  return (
    <Tile
      dark
      title="View Shield"
      icon="shield"
      color="#F3F5F8"
      soft="bg-[#1C202B]"
      pill={
        <View className="rounded-full bg-[#1C202B] px-2 py-1">
          <Text className={`text-night-text ${TYPE.label}`}>
            {off ? "Off" : unlocked ? "Unlocked" : "Live"}
          </Text>
        </View>
      }
      onPress={onPress}
    />
  );
}

export default function QuickAddScreen() {
  const router = useRouter();
  const close = useGoBack();
  const water = useDrink();
  return (
    <SheetScreen scrim="bg-ink/45" onClose={close}>
      <View className="-mx-1 gap-4">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-1 flex-row items-center gap-2">
            <View className="h-9 w-9 items-center justify-center rounded-2xl bg-ink">
              <Icon name="zap" color="#FFFFFF" />
            </View>
            <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
              Quick Actions
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={close}
            className="rounded-full border border-line bg-sand px-3 py-1 active:opacity-70"
          >
            <Text className={`text-ink ${TYPE.label}`}>Close</Text>
          </Pressable>
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace("/todos/new")}
            className="w-full flex-row items-center justify-between gap-2 rounded-[20px] border border-line bg-canvas px-3 py-2 active:opacity-70"
          >
            <View className="flex-row items-center gap-2">
              <View className="h-9 w-9 items-center justify-center rounded-2xl bg-mind-soft">
                <Icon name="alarm-clock-plus" color="#2F54EB" />
              </View>
              <Text className={`text-ink ${TYPE.title}`}>New AI To-Do</Text>
            </View>
            <View className="rounded-full bg-mind-soft px-2 py-1">
              <Text className={`text-mind ${TYPE.label}`}>+1..{TODO_MAX_REWARD} AI</Text>
            </View>
          </Pressable>
          <WaterTile water={water} />
          {ACTIONS.map(({ title, icon, currency, points, to }) => (
            <Tile
              key={title}
              title={title}
              icon={icon}
              color={COINS[currency].color}
              soft={COINS[currency].soft}
              pill={<CoinPill currency={currency} points={points} />}
              onPress={() => router.replace(to)}
            />
          ))}
          <ShieldTile onPress={() => router.replace("/blocked")} />
        </View>
        {water.error ? <ErrorText>{messageOf(water.error)}</ErrorText> : null}
      </View>
    </SheetScreen>
  );
}
