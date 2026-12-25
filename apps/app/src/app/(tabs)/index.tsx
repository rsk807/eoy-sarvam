import { Link } from "expo-router";
import { ScrollView, Text, View } from "react-native";

import { AppLogo } from "@/app-logos";
import { getSecondsLeft } from "@/blocker";
import { CoinGrid } from "@/coins";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { APPS, useSettings } from "@/settings";
import { clockText, minutesText, useEverySecond } from "@/time";
import { COINS, Card, Icon, Logo, SafeArea } from "@/ui";
import { WaterCard } from "@/water-card";

const DAY_MS = 24 * 60 * 60_000;
const REASONS = { water: "Glass of water", read: "Chapter read", quiz: "Quiz passed", unlock: "Unlock" };

function Week({ today, activeDays }: Pick<Me, "today" | "activeDays">) {
  const end = new Date(`${today}T00:00:00Z`).getTime();
  const days = Array.from({ length: 7 }, (_, index) =>
    new Date(end - (6 - index) * DAY_MS).toISOString().slice(0, 10),
  );
  return (
    <View className="flex-row justify-between">
      {days.map((day) => {
        const active = activeDays.includes(day);
        const label = new Date(`${day}T00:00:00Z`).toLocaleDateString("en", {
          weekday: "long",
          timeZone: "UTC",
        });
        return (
          <View
            key={day}
            accessible
            accessibilityLabel={`${label}, ${active ? "task done" : "no task"}`}
            className={`items-center gap-1 rounded-2xl px-1.5 py-2 ${day === today ? "border border-line bg-card" : ""}`}
          >
            <Text className="font-strong text-xs text-ink-soft">{label.slice(0, 1)}</Text>
            <View
              className={`h-8 w-8 items-center justify-center rounded-full border-2 ${active ? "border-health bg-health-soft" : "border-line"}`}
            >
              <Text className={`font-code text-xs ${active ? "text-health" : "text-ink-soft"}`}>
                {Number(day.slice(8))}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function BlockCard({ me }: { me: Me }) {
  const unguarded = useSettings((settings) => settings.unguarded);
  const apps = APPS.filter(({ id }) => !unguarded.includes(id));
  const guarded = apps.length;
  const secondsLeft = useEverySecond(getSecondsLeft);
  const title =
    guarded === 0
      ? "Nothing is blocked"
      : secondsLeft > 0
        ? `${clockText(secondsLeft)} left to scroll`
        : `${guarded} ${guarded === 1 ? "app" : "apps"} blocked`;
  return (
    <Link href="/buy" accessibilityRole="button">
      <View className="w-full flex-row items-center gap-3 rounded-[20px] bg-night p-4">
        {secondsLeft > 0 || guarded === 0 ? (
          <Icon name="lock-open" color="#FFFFFF" size={24} />
        ) : (
          <View className="flex-row">
            {apps.map(({ id }, index) => (
              <View
                key={id}
                className={`h-7 w-7 items-center justify-center rounded-full border border-night bg-card ${index > 0 ? "-ml-2" : ""}`}
              >
                <AppLogo id={id} size={17} />
              </View>
            ))}
          </View>
        )}
        <View className="flex-1">
          <Text className="font-strong text-base text-white">{title}</Text>
          <Text className="font-body text-sm text-white/70">
            {me.priceMultiplier > 1 ? "Minutes cost double right now" : "Minutes are at their normal price"}
          </Text>
        </View>
        <Text className="font-strong text-sm text-white">Buy time</Text>
      </View>
    </Link>
  );
}

function RecapCard({ me }: { me: Me }) {
  if (!me.recap || me.agent.working) {
    return null;
  }
  const { seconds, earned } = me.recap;
  return (
    <Card className="gap-1">
      <Text className="font-strong text-base text-ink">Your agent worked for {minutesText(seconds)}</Text>
      <Text className="font-body text-sm text-ink-soft">
        {earned > 0
          ? `You earned ${earned} ${earned === 1 ? "coin" : "coins"} in that time.`
          : "Next time, try one task before it finishes."}
      </Text>
    </Card>
  );
}

function Dashboard({ me }: { me: Me }) {
  const status = me.agent.working
    ? `Agent working on ${me.agent.laptop}`
    : me.laptops.length > 0
      ? "Agent idle"
      : "No laptop paired";
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <View className="flex-row items-center gap-3">
        <Logo size={40} />
        <View className="flex-1">
          <Text className="font-headline text-lg text-ink">@{me.username}</Text>
          <View className="flex-row items-center gap-1.5">
            <View className={`h-2 w-2 rounded-full ${me.agent.working ? "bg-mind" : "bg-line"}`} />
            <Text className={`font-strong text-sm ${me.agent.working ? "text-mind" : "text-ink-soft"}`}>
              {status}
            </Text>
          </View>
        </View>
        <View
          accessible
          accessibilityLabel={`${me.streak} day streak`}
          className="flex-row items-center gap-1 rounded-full border border-line bg-card px-3 py-1.5"
        >
          <Icon name="flame" color="#D97706" />
          <Text className="font-code text-base text-ink">{me.streak}</Text>
        </View>
      </View>

      <Week today={me.today} activeDays={me.activeDays} />
      <BlockCard me={me} />
      <CoinGrid balances={me.balances} />
      <RecapCard me={me} />
      <WaterCard water={me.water} />

      {me.recent.length > 0 ? (
        <Card className="gap-3">
          <Text className="font-strong text-sm text-ink-soft">Recently earned</Text>
          {me.recent.map((entry) => (
            <View key={entry.id} className="flex-row items-center justify-between">
              <Text className="font-body text-base text-ink">{REASONS[entry.reason]}</Text>
              <Text className={`font-strong text-sm ${COINS[entry.currency].text}`}>
                +{entry.amount} {COINS[entry.currency].label}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}

export default function HomeScreen() {
  return (
    <SafeArea edges={["top"]} className="flex-1 bg-canvas">
      <MeGate>{(me) => <Dashboard me={me} />}</MeGate>
    </SafeArea>
  );
}
