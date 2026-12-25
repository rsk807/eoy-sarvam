import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { AgentDot } from "@/agent-dot";
import { AppTile } from "@/app-logos";
import { getSecondsLeft } from "@/blocker";
import { CoinPill } from "@/coins";
import { CARD, LogoTile, TYPE } from "@/design";
import { dueText } from "@/due-text";
import { CURRENCIES, messageOf } from "@/me";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { FOCUS_TODAY } from "@/mock/stats";
import { APPS, useSettings } from "@/settings";
import { TabPage } from "@/tab-bar";
import { clockText, useEverySecond } from "@/time";
import { byDueDate, canStillEarn, isForToday, useTodos } from "@/todos";
import { COINS, ErrorText, Icon, Ring } from "@/ui";
import { litersText, useDrink, useWaterToday } from "@/water";

const DAY_MS = 24 * 60 * 60_000;
const REASONS = { water: "Glass of water", read: "Chapter read", quiz: "Quiz passed", unlock: "Unlock" };
const TABULAR = { fontVariant: ["tabular-nums" as const] };
const SMALL_SHADOW = { boxShadow: "0 1px 2px rgba(0, 0, 0, 0.05)" };

function Header({ me }: { me: Me }) {
  const router = useRouter();
  const alertsToday = useTodos(({ todos }) => todos.some((todo) => todo.dueAt !== null && isForToday(todo)));
  const status = me.agent.working
    ? "Claude Code working"
    : me.laptops.length > 0
      ? "Agent idle"
      : "No laptop paired";
  return (
    <View className="flex-row items-center justify-between gap-2">
      <View className="flex-1 flex-row items-center gap-2">
        <LogoTile size={36} radius={16} />
        <View className="flex-1">
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            className="font-headline text-[16px] leading-5 text-ink"
          >
            Stop Procrastinating
          </Text>
          <View className="flex-row items-center gap-1.5">
            <AgentDot working={me.agent.working} size={8} />
            <Text
              numberOfLines={1}
              className={`flex-1 ${TYPE.label} ${me.agent.working ? "text-mind" : "text-ink-soft"}`}
            >
              {status}
            </Text>
          </View>
        </View>
      </View>
      <View className="flex-row items-center gap-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={alertsToday ? "Notifications, alerts planned today" : "Notifications"}
          hitSlop={6}
          onPress={() => router.navigate("/notifications")}
          className="h-9 w-9 items-center justify-center rounded-full border border-line bg-card active:opacity-70"
          style={SMALL_SHADOW}
        >
          <Icon name="bell" size={19} />
          {alertsToday ? (
            <View className="absolute right-2 top-1.5 h-2 w-2 rounded-full border border-card bg-mind" />
          ) : null}
        </Pressable>
        <View
          accessible
          accessibilityLabel={`${me.streak} day streak`}
          className="flex-row items-center gap-1 rounded-full border border-line bg-card px-2 py-1"
          style={SMALL_SHADOW}
        >
          <Icon name="flame" size={18} color="#D97706" />
          <Text className="font-code text-[15px] leading-5 text-ink">{me.streak}</Text>
        </View>
      </View>
    </View>
  );
}

function dayLook(day: string, today: string, active: boolean) {
  if (day === today) {
    return { circle: "bg-ink", number: "text-white" };
  }
  if (active) {
    return { circle: "border-2 border-health bg-health-soft", number: "text-health" };
  }
  return {
    circle: `border border-line-deep ${day > today ? "border-dashed" : ""}`,
    number: "text-ink-soft",
  };
}

/** The last five days, today and tomorrow. */
function Week({ today, activeDays }: Pick<Me, "today" | "activeDays">) {
  const start = new Date(`${today}T00:00:00Z`).getTime() - 5 * DAY_MS;
  const days = Array.from({ length: 7 }, (_, index) =>
    new Date(start + index * DAY_MS).toISOString().slice(0, 10),
  );
  return (
    <View className="flex-row items-center gap-1.5">
      {days.map((day) => {
        const active = activeDays.includes(day);
        const { circle, number } = dayLook(day, today, active);
        const name = new Date(`${day}T00:00:00Z`).toLocaleDateString("en", {
          weekday: "long",
          timeZone: "UTC",
        });
        return (
          <View
            key={day}
            accessible
            accessibilityLabel={`${name}, ${active ? "task done" : "no task"}`}
            className={`flex-1 items-center gap-1 rounded-2xl py-2 ${day === today ? "border-2 border-ink bg-card" : ""}`}
            style={day === today ? SMALL_SHADOW : undefined}
          >
            <Text
              className={`font-label text-[11px] leading-4 ${day === today ? "text-ink" : "text-ink-soft"}`}
            >
              {name.slice(0, 1)}
            </Text>
            <View className={`h-8 w-8 items-center justify-center rounded-full ${circle}`}>
              <Text className={`font-code text-[12px] leading-4 ${number}`}>{Number(day.slice(8))}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const NO_FOCUS = { ...FOCUS_TODAY, minutes: 0, change: 0 };

/** The mock would be wrong for somebody who has not done anything yet. */
function FocusCard({ started }: { started: boolean }) {
  const { minutes, change, target } = started ? FOCUS_TODAY : NO_FOCUS;
  return (
    <View className={`flex-1 justify-between gap-3 p-3 ${CARD}`}>
      <View className="flex-row items-start justify-between gap-1">
        <View>
          <Text className={`text-ink-soft ${TYPE.label}`}>Focus Saved</Text>
          <View className="mt-0.5 flex-row items-baseline gap-1">
            <Text className={`text-ink ${TYPE.headlineLarge}`} style={TABULAR}>
              {minutes}
            </Text>
            <Text className={`text-ink-soft ${TYPE.note}`}>min</Text>
          </View>
        </View>
        {change > 0 ? (
          <View className="rounded-full bg-health-soft px-2 py-0.5">
            <Text className="font-code text-[11px] leading-4 text-good">+{change}%</Text>
          </View>
        ) : null}
      </View>
      <View className="flex-row items-center justify-between gap-2">
        <View className="h-14 w-14 items-center justify-center">
          <Ring
            size={51}
            width={5}
            progress={minutes / target}
            colors={["#111318", "#111318"]}
            fill="#F7F6F2"
          >
            <Text className="font-code text-[11px] leading-4 text-ink">
              {Math.round((minutes / target) * 100)}%
            </Text>
          </Ring>
        </View>
        <View className="items-end">
          <Text className="font-code text-[12px] leading-4 text-ink">
            {minutes} / {target}m
          </Text>
          <Text className="font-body text-[11px] leading-4 text-ink-soft">Daily target</Text>
        </View>
      </View>
    </View>
  );
}

function WalletCard({ balances }: { balances: Me["balances"] }) {
  const router = useRouter();
  return (
    <View className={`flex-1 justify-between gap-2 p-3 ${CARD}`}>
      <View className="flex-row items-center justify-between">
        <Text className={`text-ink-soft ${TYPE.label}`}>Wallet Coins</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Spend coins"
          hitSlop={16}
          onPress={() => router.navigate("/buy")}
        >
          <Text className="font-label text-[11px] leading-4 text-mind">Spend</Text>
        </Pressable>
      </View>
      <View className="flex-row flex-wrap gap-1">
        {CURRENCIES.map((currency) => {
          const { label, icon, color, soft, text } = COINS[currency];
          return (
            <View
              key={currency}
              accessible
              accessibilityLabel={`${balances[currency]} ${label}`}
              className={`min-w-[45%] flex-1 rounded-2xl px-2 py-1 ${soft}`}
            >
              <View className="flex-row items-center gap-1.5">
                <Icon name={icon} size={14} color={color} />
                <Text className="font-code text-[14px] leading-[18px] text-ink">{balances[currency]}</Text>
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                className={`font-note text-[10px] leading-[14px] ${text}`}
              >
                {label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function ShieldCard() {
  const router = useRouter();
  const unguarded = useSettings((settings) => settings.unguarded);
  const secondsLeft = useEverySecond(getSecondsLeft);
  const apps = APPS.filter(({ id }) => !unguarded.includes(id));
  const state =
    apps.length === 0
      ? { title: "Shield Off · no apps guarded", text: "Tap to choose apps", to: "/settings/apps" as const }
      : secondsLeft > 0
        ? {
            title: `Unlocked · ${clockText(secondsLeft)} left`,
            text: "Tap to see your break",
            to: "/unlocked" as const,
          }
        : {
            title: `Shield Active · ${apps.length} ${apps.length === 1 ? "app" : "apps"}`,
            text: "Tap to open block screen",
            to: "/blocked" as const,
          };
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate(state.to)}
      className={`flex-row items-center justify-between gap-2 px-3 py-2 active:opacity-70 ${CARD}`}
    >
      <View className="flex-1 flex-row items-center gap-2">
        {apps.length === 0 ? (
          <Icon name="shield-off" size={24} color="#5A6070" />
        ) : (
          <View className="flex-row">
            {apps.map(({ id }, index) => (
              <View
                key={id}
                className={`rounded-[10px] border-2 border-card bg-card ${index > 0 ? "-ml-1.5" : ""}`}
              >
                <AppTile id={id} size={24} />
              </View>
            ))}
          </View>
        )}
        <View className="flex-1">
          <Text numberOfLines={1} className="font-headline text-[14px] leading-5 text-ink" style={TABULAR}>
            {state.title}
          </Text>
          <Text numberOfLines={1} className="font-body text-[12px] leading-4 text-ink-soft">
            {state.text}
          </Text>
        </View>
      </View>
      <View className="rounded-full bg-ink px-2 py-1">
        <Text className={`text-white ${TYPE.label}`}>View</Text>
      </View>
    </Pressable>
  );
}

function WaterCard({ water: { glasses, cap } }: { water: Me["water"] }) {
  const router = useRouter();
  const { drunkMl, targetGlasses } = useWaterToday(glasses);
  const { drink, isPending, error } = useDrink();
  return (
    <View className={`gap-2 p-3 ${CARD}`}>
      <View className="flex-row items-center justify-between gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Opens the water tracker"
          hitSlop={{ top: 12, bottom: 12, left: 12 }}
          onPress={() => router.navigate("/water")}
          className="flex-1 flex-row items-center gap-2 active:opacity-70"
        >
          <View className="h-10 w-10 items-center justify-center rounded-2xl border border-health/30 bg-health-soft">
            <Icon name="droplet" color={COINS.health.color} />
          </View>
          <View className="flex-1">
            <Text className={`text-ink ${TYPE.title}`} style={TABULAR}>
              Water · {litersText(drunkMl)}
            </Text>
            <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`} style={TABULAR}>
              {glasses} of {targetGlasses} glasses · {Math.min(glasses, cap)}/{cap} cap
            </Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add 1 glass"
          accessibilityState={{ disabled: isPending, busy: isPending }}
          disabled={isPending}
          hitSlop={4}
          onPress={() => drink()}
          className={`h-10 flex-row items-center gap-1 rounded-full bg-ink px-3 active:opacity-80 ${isPending ? "opacity-50" : ""}`}
        >
          <Icon name="glass-water" size={16} color="#FFFFFF" />
          <Text className={`text-white ${TYPE.label}`}>+1 Glass</Text>
        </Pressable>
      </View>
      {error ? <ErrorText>{messageOf(error)}</ErrorText> : null}
    </View>
  );
}

function TextLink({
  title,
  arrow = false,
  onPress,
}: {
  title: string;
  arrow?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={{ top: 16, bottom: 16, left: 4, right: 12 }}
      onPress={onPress}
      className="flex-row items-center gap-0.5 active:opacity-60"
    >
      <Text className={`text-mind ${TYPE.label}`}>{title}</Text>
      {arrow ? <Icon name="arrow-right" size={14} color="#2F54EB" /> : null}
    </Pressable>
  );
}

function NextTodo() {
  const router = useRouter();
  const todos = useTodos((state) => state.todos);
  const next = todos.filter(({ doneAt }) => doneAt === null).sort(byDueDate)[0];
  const openBoard = () => router.navigate("/tasks?board=todos");
  if (!next) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.navigate("/todos/new")}
        className="min-h-[48px] flex-row items-center gap-2 rounded-[20px] border border-line bg-card px-3 py-2 active:opacity-70"
      >
        <Icon name="circle-plus" color="#2F54EB" />
        <Text className="flex-1 font-title text-[13px] leading-[18px] text-ink">Add your next to-do</Text>
        <Text className={`text-mind ${TYPE.label}`}>New</Text>
      </Pressable>
    );
  }
  const points = isForToday(next) && !canStillEarn(todos) ? 0 : next.points;
  return (
    <View className="flex-row items-center justify-between gap-2 rounded-[20px] border border-line bg-card px-3 py-2">
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`Prove ${next.title}`}
        accessibilityState={{ checked: false }}
        hitSlop={{ top: 14, bottom: 14, left: 14, right: 4 }}
        onPress={() => router.navigate({ pathname: "/todos/[id]/proof", params: { id: next.id } })}
        className="h-5 w-5 rounded-full border-2 active:opacity-60"
        style={{ borderColor: COINS[next.currency].color }}
      />
      <Pressable
        accessibilityRole="button"
        hitSlop={{ top: 14, bottom: 14 }}
        onPress={openBoard}
        className="flex-1 flex-row items-center gap-2 active:opacity-60"
      >
        <Text numberOfLines={1} className="shrink font-title text-[13px] leading-[18px] text-ink">
          {next.title}
        </Text>
        {next.dueAt === null ? null : (
          <Text className="font-code text-[11px] leading-4 text-ink-soft">{dueText(next.dueAt)}</Text>
        )}
        <CoinPill currency={next.currency} points={points} look="code" />
      </Pressable>
      <TextLink title="All" arrow onPress={openBoard} />
    </View>
  );
}

function ActivityRow({ children }: { children: ReactNode }) {
  return <View className="flex-row items-center justify-between border-t border-line py-2">{children}</View>;
}

function RecentActivity({ recent }: { recent: Me["recent"] }) {
  const router = useRouter();
  return (
    <View className="rounded-[20px] border border-line bg-card px-3 py-2">
      <View className="flex-row items-center justify-between py-1">
        <Text className={`text-ink-soft ${TYPE.label}`}>Recent Activity</Text>
        <TextLink title="All Tasks" onPress={() => router.navigate("/tasks?board=habits")} />
      </View>
      {recent.slice(0, 2).map(({ id, reason, currency, amount }) => (
        <ActivityRow key={id}>
          <View className="flex-1 flex-row items-center gap-2">
            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: COINS[currency].color }} />
            <Text numberOfLines={1} className={`flex-1 text-ink ${TYPE.note}`}>
              {REASONS[reason]}
            </Text>
          </View>
          <Text className={`font-code text-[12px] leading-4 ${COINS[currency].text}`}>
            +{amount} {COINS[currency].label}
          </Text>
        </ActivityRow>
      ))}
      {recent.length === 0 ? (
        <ActivityRow>
          <Text className={`text-ink-soft ${TYPE.note}`}>
            Drink a glass of water to earn your first coin.
          </Text>
        </ActivityRow>
      ) : null}
    </View>
  );
}

function Dashboard({ me }: { me: Me }) {
  return (
    <>
      <Header me={me} />
      <Week today={me.today} activeDays={me.activeDays} />
      <View className="flex-row gap-2">
        <FocusCard started={me.activeDays.length > 0} />
        <WalletCard balances={me.balances} />
      </View>
      <ShieldCard />
      <WaterCard water={me.water} />
      <NextTodo />
      <RecentActivity recent={me.recent} />
    </>
  );
}

export default function HomeScreen() {
  return (
    <TabPage>
      <MeGate>{(me) => <Dashboard me={me} />}</MeGate>
    </TabPage>
  );
}
