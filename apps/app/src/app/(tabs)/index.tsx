import { useRouter } from "expo-router";
import LottieView from "lottie-react-native";
import type { ReactNode } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { AgentDot } from "@/agent-dot";
import { AppTile } from "@/app-logos";
import { getSecondsLeft } from "@/blocker";
import { TYPE } from "@/design";
import { CURRENCIES, longestBreak, messageOf, useMe } from "@/me";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { Fill, Pop, Rise, RollingNumber } from "@/motion";
import { FOCUS_TARGET } from "@/rewards";
import { Scene } from "@/scene";
import { APPS, useSettings } from "@/settings";
import { TabPage } from "@/tab-bar";
import { clockText, useEverySecond } from "@/time";
import { COINS, ErrorText, SmallButton } from "@/ui";
import { glassesText, useDrink, useTargetGlasses } from "@/water";

import streakFire from "../../../assets/streak-fire.json";

const DAY_MS = 24 * 60 * 60_000;
const REASONS = {
  water: "Glass of water",
  read: "Chapter read",
  quiz: "Quiz passed",
  todo: "To-do finished",
  unlock: "Unlock",
};
const TABULAR = { fontVariant: ["tabular-nums" as const] };
const NOTE = "min-h-[72px] rounded-[20px] bg-card py-3 pl-4 pr-3";

const focusMinutes = (me: Me) => Math.floor(me.agent.secondsToday / 60);

const nameOfDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en", { weekday: "long", timeZone: "UTC" });

function Header({ me }: { me: Me }) {
  const router = useRouter();
  const status = me.agent.working
    ? "Claude Code is working"
    : me.laptops.length > 0
      ? "Your agent is idle"
      : "No laptop paired";
  return (
    <View className="flex-row items-center justify-between gap-2">
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Shows your agent's last run"
        disabled={me.recap === null}
        onPress={() => router.navigate("/agent-finished")}
        className="min-h-[48px] flex-1 flex-row items-center gap-2 active:opacity-60"
      >
        <AgentDot working={me.agent.working} size={8} />
        <Text numberOfLines={1} className="flex-1 font-note text-[14px] leading-5 text-ink">
          {status}
        </Text>
      </Pressable>
      <View accessible accessibilityLabel={`${me.streak} day streak`} className="flex-row items-center gap-1">
        {/* The drawing has wide empty edges, which the margin takes back. */}
        <LottieView source={streakFire} autoPlay loop style={{ width: 38, height: 38, margin: -9 }} />
        <Text className="font-code text-[15px] leading-5 text-ink">{me.streak}</Text>
      </View>
    </View>
  );
}

/** The minutes the agent worked today while the apps were blocked. */
function Clock({ me }: { me: Me }) {
  const { width } = useWindowDimensions();
  return (
    <View className="items-center">
      <Text accessibilityRole="header" className="font-note text-[16px] leading-6 text-ink">
        {nameOfDay(me.today)} {Number(me.today.slice(8))}
      </Text>
      {/* The font leaves room above and below the digits, which the margin takes back. */}
      <View style={{ marginVertical: -12 }}>
        <RollingNumber
          value={focusMinutes(me)}
          rollIn
          size={Math.min(120, width * 0.32)}
          className="font-headline text-ink"
        />
      </View>
      <Text className="font-note text-[16px] leading-6 text-ink">of {FOCUS_TARGET} minutes saved</Text>
    </View>
  );
}

const dayLook = (day: string, today: string, active: boolean) => {
  if (day === today) {
    return { circle: "bg-ink", number: "font-code text-on-ink" };
  }
  return {
    circle: `border border-scene-soft ${active ? "bg-ink/15" : ""} ${day > today ? "border-dashed" : ""}`,
    number: "font-code-soft text-ink",
  };
};

/** The last five days, today and tomorrow. */
function Week({ today, activeDays }: Pick<Me, "today" | "activeDays">) {
  const start = new Date(`${today}T00:00:00Z`).getTime() - 5 * DAY_MS;
  const days = Array.from({ length: 7 }, (_, index) =>
    new Date(start + index * DAY_MS).toISOString().slice(0, 10),
  );
  return (
    <View className="flex-row justify-center gap-1.5">
      {days.map((day, index) => {
        const active = activeDays.includes(day);
        const { circle, number } = dayLook(day, today, active);
        return (
          <Pop key={day} order={index}>
            <View
              accessible
              accessibilityLabel={`${nameOfDay(day)}, ${active ? "task done" : "no task"}`}
              className={`h-9 w-9 items-center justify-center rounded-full ${circle}`}
            >
              <Text maxFontSizeMultiplier={1.3} className={`text-[13px] leading-4 ${number}`}>
                {Number(day.slice(8))}
              </Text>
            </View>
          </Pop>
        );
      })}
    </View>
  );
}

function NoteText({ title, text }: { title: string; text: string }) {
  return (
    <View className="flex-1">
      <Text numberOfLines={1} className="font-strong text-[15px] leading-[22px] text-ink" style={TABULAR}>
        {title}
      </Text>
      <Text className={`text-ink-soft ${TYPE.note}`} style={TABULAR}>
        {text}
      </Text>
    </View>
  );
}

function Note({ order, children }: { order: number; children: ReactNode }) {
  return (
    <Rise order={order}>
      <View className={`flex-row items-center justify-between gap-3 overflow-hidden ${NOTE}`}>
        {children}
      </View>
    </Rise>
  );
}

function BreakNote({ me }: { me: Me }) {
  const router = useRouter();
  const minutes = longestBreak(me);
  if (minutes === undefined) {
    return (
      <Note order={3}>
        <NoteText title="No break saved up" text="Do a task to earn one" />
        <SmallButton title="Earn" label="Earn coins" onPress={() => router.navigate("/quick-add")} />
      </Note>
    );
  }
  return (
    <Note order={3}>
      <NoteText
        title={`${minutes} min to spend`}
        text={me.priceMultiplier > 1 ? "Double price while Claude works" : "Normal price right now"}
      />
      <SmallButton
        title="Unlock"
        label="Buy break time"
        icon="lock-open"
        onPress={() => router.navigate("/buy")}
      />
    </Note>
  );
}

/** What is locked, and the coins to unlock it with. */
function LockNote({ balances }: { balances: Me["balances"] }) {
  const router = useRouter();
  const unguarded = useSettings((settings) => settings.unguarded);
  const secondsLeft = useEverySecond(getSecondsLeft);
  const apps = APPS.filter(({ id }) => !unguarded.includes(id));
  const state =
    apps.length === 0
      ? { title: "No apps are locked", hint: "Choose apps to lock", to: "/profile" as const }
      : secondsLeft > 0
        ? {
            title: `Unlocked, ${clockText(secondsLeft)} left`,
            hint: "Shows your break",
            to: "/unlocked" as const,
          }
        : { title: "Locked now", hint: "Shows the lock screen", to: "/blocked" as const };
  return (
    <Rise order={4}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={state.hint}
        onPress={() => router.navigate(state.to)}
        className={`gap-3 active:opacity-70 ${NOTE}`}
      >
        <View className="flex-row items-center justify-between gap-2">
          <Text className={`text-ink-soft ${TYPE.note}`} style={TABULAR}>
            {state.title}
          </Text>
          <View className="flex-row gap-1">
            {apps.map(({ id }) => (
              <AppTile key={id} id={id} size={28} />
            ))}
          </View>
        </View>
        <View className="flex-row flex-wrap justify-between gap-x-3 gap-y-1">
          {CURRENCIES.map((currency) => (
            <Text key={currency} className={`${COINS[currency].text} ${TYPE.note}`}>
              <Text className="font-code text-[15px]">{balances[currency]}</Text> {COINS[currency].label}
            </Text>
          ))}
        </View>
      </Pressable>
    </Rise>
  );
}

/** The last thing that earned coins. */
function LatestNote({ latest }: { latest: Me["recent"][number] | undefined }) {
  return (
    <Note order={5}>
      <NoteText
        title={latest ? REASONS[latest.reason] : "Nothing earned yet"}
        text={latest ? "Latest activity" : "Drink a glass of water to earn your first coin"}
      />
      {latest ? (
        <Text className={`pr-1 font-code text-[13px] leading-[18px] ${COINS[latest.currency].text}`}>
          +{latest.amount} {COINS[latest.currency].label}
        </Text>
      ) : null}
    </Note>
  );
}

function WaterNote({ glasses }: { glasses: number }) {
  const target = useTargetGlasses();
  const { drink, isPending, error } = useDrink();
  return (
    <>
      <Note order={6}>
        <NoteText title={`Water, ${glassesText(glasses)}`} text={`${glasses} of ${target} glasses`} />
        <SmallButton title="Glass" label="Add 1 glass" icon="plus" busy={isPending} onPress={() => drink()} />
        <View className="absolute inset-x-0 bottom-0 h-1 overflow-hidden">
          <Fill value={glasses / target} color="bg-health" />
        </View>
      </Note>
      {error ? (
        <View className="rounded-2xl bg-card p-3">
          <ErrorText>{messageOf(error)}</ErrorText>
        </View>
      ) : null}
    </>
  );
}

function Dashboard({ me }: { me: Me }) {
  return (
    <View className="flex-1 justify-between gap-6">
      <View className="gap-1">
        <Header me={me} />
        <Clock me={me} />
        <View className="mt-4">
          <Week today={me.today} activeDays={me.activeDays} />
        </View>
      </View>
      <View className="gap-2">
        <BreakNote me={me} />
        <LockNote balances={me.balances} />
        <LatestNote latest={me.recent[0]} />
        <WaterNote glasses={me.water.glasses} />
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const { data: me } = useMe();
  return (
    <TabPage scene={<Scene climbed={me ? focusMinutes(me) / FOCUS_TARGET : 0} />}>
      <MeGate>{(loaded) => <Dashboard me={loaded} />}</MeGate>
    </TabPage>
  );
}
