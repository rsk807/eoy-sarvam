import { useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { CoinPill, SoonPill } from "@/coins";
import { TYPE, useGoBack } from "@/design";
import { messageOf, useMe } from "@/me";
import type { Currency } from "@/me";
import { CALL_REWARD, GYM_REWARD, READING_REWARD, SKILL_REWARD } from "@/rewards";
import { SheetScreen } from "@/sheet";
import { COINS, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";
import { glassesText, useDrink } from "@/water";

/** An action without a screen yet is shown as coming soon. */
const ACTIONS: Array<{ title: string; icon: IconName; currency: Currency; points: number; to?: Href }> = [
  { title: "Read a Chapter", icon: "book-open", currency: "mind", points: READING_REWARD, to: "/read" },
  { title: "2-min Skill Quiz", icon: "graduation-cap", currency: "mind", points: SKILL_REWARD },
  { title: "Start Gym Timer", icon: "dumbbell", currency: "strength", points: GYM_REWARD },
  { title: "Call Family", icon: "phone", currency: "charisma", points: CALL_REWARD },
];

function Tile({
  title,
  icon,
  color,
  soft,
  pill,
  busy = false,
  onPress,
}: {
  title: string;
  icon: IconName;
  color: string;
  soft: string;
  pill: ReactNode;
  busy?: boolean;
  /** Without it the tile cannot be tapped. */
  onPress?: (() => void) | undefined;
}) {
  const blocked = busy || onPress === undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: blocked, busy }}
      disabled={blocked}
      onPress={onPress}
      className={`min-w-[45%] flex-1 justify-between gap-3 rounded-[20px] border border-line bg-canvas p-3 active:opacity-70 ${blocked ? "opacity-50" : ""}`}
    >
      <View className="flex-row items-center justify-between">
        <View className={`h-9 w-9 items-center justify-center rounded-2xl ${soft}`}>
          <Icon name={icon} color={color} />
        </View>
        {pill}
      </View>
      <Text numberOfLines={1} className={`text-ink ${TYPE.title}`}>
        {title}
      </Text>
    </Pressable>
  );
}

function WaterTile({ water: { drink, isPending } }: { water: ReturnType<typeof useDrink> }) {
  const { data: me } = useMe();
  const glasses = me?.water.glasses ?? 0;
  const [before] = useState(glasses);
  const earns = me === undefined || me.water.glasses < me.water.cap;
  return (
    <Tile
      title={glasses > before ? `Added · ${glassesText(glasses)}` : "+1 Glass Water"}
      icon="droplet"
      color={COINS.health.color}
      soft={COINS.health.soft}
      busy={isPending}
      pill={<CoinPill currency="health" points={earns ? 1 : 0} />}
      onPress={() => drink()}
    />
  );
}

export default function QuickAddScreen() {
  const router = useRouter();
  const close = useGoBack();
  const water = useDrink();
  return (
    <SheetScreen scrim="bg-ink/45" swipeToClose onClose={close}>
      <View className="-mx-1 gap-4">
        <View className="flex-row items-center gap-2">
          <View className="h-9 w-9 items-center justify-center rounded-2xl bg-ink">
            <Icon name="zap" color="#FFFFFF" />
          </View>
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            Quick Actions
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace("/todo/new")}
            className="w-full flex-row items-center justify-between gap-2 rounded-[20px] border border-line bg-canvas p-3 active:opacity-70"
          >
            <View className="flex-row items-center gap-2">
              <View className="h-9 w-9 items-center justify-center rounded-2xl bg-mind-soft">
                <Icon name="sparkles" color="#2F54EB" />
              </View>
              <Text className={`text-ink ${TYPE.title}`}>New AI To-Do</Text>
            </View>
            <Icon name="arrow-right" color="#5A6070" />
          </Pressable>
          <WaterTile water={water} />
          {ACTIONS.map(({ title, icon, currency, points, to }) => (
            <Tile
              key={title}
              title={title}
              icon={icon}
              color={COINS[currency].color}
              soft={COINS[currency].soft}
              pill={to ? <CoinPill currency={currency} points={points} /> : <SoonPill />}
              onPress={to === undefined ? undefined : () => router.replace(to)}
            />
          ))}
        </View>
        {water.error ? <ErrorText>{messageOf(water.error)}</ErrorText> : null}
      </View>
    </SheetScreen>
  );
}
