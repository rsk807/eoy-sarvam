import { useRouter } from "expo-router";
import type { Href } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { CoinPill, SoonPill } from "@/coins";
import type { ColorName } from "@/colors";
import { RoundButton, TYPE, useGoBack } from "@/design";
import { messageOf, useMe } from "@/me";
import type { Currency } from "@/me";
import { Pop } from "@/motion";
import { READING_REWARD } from "@/rewards";
import { SceneBackdrop } from "@/scene";
import { SheetScreen } from "@/sheet";
import { COINS, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";
import { glassesText, useDrink } from "@/water";

/** An action without a screen yet is shown as coming soon. */
const ACTIONS: Array<{ title: string; icon: IconName; currency: Currency; points?: number; to?: Href }> = [
  { title: "Read a chapter", icon: "book-open", currency: "mind", points: READING_REWARD, to: "/read" },
  { title: "Skill quiz", icon: "graduation-cap", currency: "mind" },
  { title: "Gym timer", icon: "dumbbell", currency: "strength" },
  { title: "Call family", icon: "phone", currency: "charisma" },
];

function Tile({
  order,
  title,
  icon,
  color,
  soft,
  pill,
  busy = false,
  onPress,
}: {
  order: number;
  title: string;
  icon: IconName;
  color: ColorName;
  soft: string;
  pill: ReactNode;
  busy?: boolean;
  /** Without it the tile cannot be tapped. */
  onPress?: (() => void) | undefined;
}) {
  const blocked = busy || onPress === undefined;
  return (
    <Pop order={order} className="min-w-[45%] flex-1">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: blocked, busy }}
        disabled={blocked}
        onPress={onPress}
        className={`justify-between gap-3 rounded-[20px] border border-line bg-canvas p-3 active:opacity-70 ${blocked ? "opacity-50" : ""}`}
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
    </Pop>
  );
}

function WaterTile({ water: { drink, isPending, isSuccess } }: { water: ReturnType<typeof useDrink> }) {
  const { data: me } = useMe();
  const glasses = me?.water.glasses ?? 0;
  const earns = me === undefined || me.water.glasses < me.water.cap;
  return (
    <Tile
      order={1}
      title={isPending || isSuccess ? `Added, ${glassesText(glasses)}` : "Glass of water"}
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
    <View className="flex-1">
      <SceneBackdrop />
      <SheetScreen swipeToClose onClose={close}>
        <View className="flex-row items-center justify-between">
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            What now?
          </Text>
          <RoundButton icon="x" label="Close" onPress={close} />
        </View>
        <View className="flex-row flex-wrap gap-3">
          <Tile
            order={0}
            title="New AI to-do"
            icon="sparkles"
            color="mind"
            soft="bg-mind-soft"
            pill={<Icon name="arrow-right" size={16} color="ink-soft" />}
            onPress={() => router.replace("/todo/new")}
          />
          <WaterTile water={water} />
          {ACTIONS.map(({ title, icon, currency, points, to }, index) => (
            <Tile
              key={title}
              order={index + 2}
              title={title}
              icon={icon}
              color={COINS[currency].color}
              soft={COINS[currency].soft}
              pill={
                to && points !== undefined ? <CoinPill currency={currency} points={points} /> : <SoonPill />
              }
              onPress={to === undefined ? undefined : () => router.replace(to)}
            />
          ))}
        </View>
        {water.error ? <ErrorText>{messageOf(water.error)}</ErrorText> : null}
      </SheetScreen>
    </View>
  );
}
