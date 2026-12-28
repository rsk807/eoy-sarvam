import { useRouter } from "expo-router";
import type { Href } from "expo-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { CoinPill, SoonPill } from "@/coins";
import type { ColorName } from "@/colors";
import { TYPE, useGoBack } from "@/design";
import { useGym, useGymClock } from "@/gym";
import { messageOf, useMe } from "@/me";
import type { Currency } from "@/me";
import { Pop } from "@/motion";
import { READING_REWARD } from "@/rewards";
import { SceneBackdrop } from "@/scene";
import type { GymStatus } from "@/settings";
import { SheetScreen } from "@/sheet";
import { COINS, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";
import { useDrink, useGlassesText } from "@/water";

/** An action without a screen yet is shown as coming soon. Without points, what it pays depends on how it goes. */
type Action = {
  title: "quickAdd.read" | "maths.title" | "quickAdd.gym" | "quickAdd.family";
  icon: IconName;
  currency: Currency;
  points?: number;
  to?: Href;
};
/** In rows of two, below the first row. */
const ACTIONS: Array<Array<Action>> = [
  [
    { title: "quickAdd.read", icon: "book-open", currency: "mind", points: READING_REWARD, to: "/read" },
    { title: "maths.title", icon: "graduation-cap", currency: "mind", to: "/maths" },
  ],
  [
    { title: "quickAdd.gym", icon: "dumbbell", currency: "strength", to: "/gym" },
    { title: "quickAdd.family", icon: "phone", currency: "charisma", to: "/call" },
  ],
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
    <Pop order={order} className="flex-1">
      {/* With `flex-1` here its height counts as 0, and the sheet is then too short for its tiles. */}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: blocked, busy }}
        disabled={blocked}
        onPress={onPress}
        className={`grow justify-between gap-3 rounded-[20px] border border-line bg-canvas p-3 active:opacity-70 ${blocked ? "opacity-50" : ""}`}
      >
        <View className="flex-row items-center justify-between">
          <View className={`h-9 w-9 items-center justify-center rounded-2xl ${soft}`}>
            <Icon name={icon} color={color} />
          </View>
          {pill}
        </View>
        <Text numberOfLines={2} className={`text-ink ${TYPE.title}`}>
          {title}
        </Text>
      </Pressable>
    </Pop>
  );
}

function WaterTile({ water: { drink, isPending, isSuccess } }: { water: ReturnType<typeof useDrink> }) {
  const { t } = useTranslation();
  const { data: me } = useMe();
  const glassesText = useGlassesText();
  const glasses = me?.water.glasses ?? 0;
  const earns = me === undefined || me.water.glasses < me.water.cap;
  return (
    <Tile
      order={1}
      title={
        isPending || isSuccess
          ? t("quickAdd.waterAdded", { amount: glassesText(glasses) })
          : t("quickAdd.water")
      }
      icon="droplet"
      color={COINS.health.color}
      soft={COINS.health.soft}
      busy={isPending}
      pill={<CoinPill currency="health" points={earns ? 1 : 0} />}
      onPress={() => drink()}
    />
  );
}

function CallPill() {
  const { data: me } = useMe();
  return me ? (
    <CoinPill currency="charisma" points={me.calls.paid < me.calls.limit ? me.calls.reward : 0} capped />
  ) : (
    <CoinPill currency="charisma" />
  );
}

/** How long the session has been running, or what it pays when there is none. */
function GymPill({ status }: { status: GymStatus }) {
  const { t } = useTranslation();
  const { seconds, paidToday, running } = useGymClock(status);
  if (!running) {
    return <CoinPill currency="strength" points={paidToday ? 0 : status.reward} capped />;
  }
  return (
    <View className="shrink-0 rounded-full bg-strength-soft px-2 py-1">
      <Text className={`text-strength ${TYPE.label}`} style={{ fontVariant: ["tabular-nums"] }}>
        {Math.floor(seconds / 60)} {t("units.min")}
      </Text>
    </View>
  );
}

export default function QuickAddScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const close = useGoBack();
  const water = useDrink();
  const { data: gym } = useGym();
  return (
    <View className="flex-1">
      <SceneBackdrop />
      <SheetScreen swipeToClose onClose={close}>
        <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
          {t("quickAdd.title")}
        </Text>
        <View className="gap-3">
          <View className="flex-row gap-3">
            <Tile
              order={0}
              title={t("quickAdd.todo")}
              icon="sparkles"
              color="mind"
              soft="bg-mind-soft"
              pill={<Icon name="arrow-right" size={16} color="ink-soft" />}
              onPress={() => router.replace("/todo/new")}
            />
            <WaterTile water={water} />
          </View>
          {ACTIONS.map((actions, row) => (
            <View key={actions[0]?.title} className="flex-row gap-3">
              {actions.map(({ title, icon, currency, points, to }, column) => (
                <Tile
                  key={title}
                  order={(row + 1) * 2 + column}
                  title={t(title)}
                  icon={icon}
                  color={COINS[currency].color}
                  soft={COINS[currency].soft}
                  pill={
                    title === "quickAdd.family" ? (
                      <CallPill />
                    ) : title === "quickAdd.gym" && gym ? (
                      <GymPill status={gym} />
                    ) : to ? (
                      <CoinPill currency={currency} {...(points !== undefined && { points })} />
                    ) : (
                      <SoonPill />
                    )
                  }
                  onPress={to === undefined ? undefined : () => router.replace(to)}
                />
              ))}
            </View>
          ))}
        </View>
        {water.error ? <ErrorText>{messageOf(water.error, t)}</ErrorText> : null}
      </SheetScreen>
    </View>
  );
}
