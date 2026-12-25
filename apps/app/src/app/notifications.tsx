import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { STREAK_SAVER_HOUR, useAlertSettings } from "@/alert-settings";
import { ChoicePill } from "@/choice-pill";
import { CoinPill } from "@/coins";
import { CARD, Page, PageHeader, TYPE } from "@/design";
import { messageOf, useMe } from "@/me";
import type { Me } from "@/me";
import { useReadAlerts } from "@/read-alerts";
import { nextReminder } from "@/reminders";
import { WATER_REWARD } from "@/rewards";
import { minutesText, useNow } from "@/time";
import { useTodos } from "@/todos";
import type { Todo } from "@/todos";
import { Button, COINS, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";
import { useWaterToday } from "@/water";
import { dayText, timeText } from "@/when";

const FILTERS = { all: "All", upcoming: "Upcoming", alarms: "Alarms", agent: "Agent" };
type Filter = keyof typeof FILTERS;
const FILTER_KEYS = ["all", "upcoming", "alarms", "agent"] as const;
/** The full list is behind the Upcoming filter. */
const SHOWN_IN_ALL = 2;

const EARNED = {
  water: { title: "Logged a glass of water", icon: "droplet" },
  read: { title: "Finished a chapter", icon: "book-open" },
  quiz: { title: "Passed a chapter quiz", icon: "book-open" },
  unlock: { title: "Bought app time", icon: "lock-open" },
} as const;

const streakTime = () => timeText(new Date(new Date().setHours(STREAK_SAVER_HOUR, 0, 0, 0)));

function Tile({ icon, color, soft }: { icon: IconName; color: string; soft: string }) {
  return (
    <View className={`h-8 w-8 items-center justify-center rounded-2xl ${soft}`}>
      <Icon name={icon} size={17} color={color} filled={icon === "droplet" || icon === "flame"} />
    </View>
  );
}

function CardButton({
  title,
  dark = false,
  plain = false,
  onPress,
}: {
  title: string;
  dark?: boolean;
  plain?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={{ top: 11, bottom: 11 }}
      onPress={onPress}
      className={`rounded-full border px-2 py-1 active:opacity-70 ${dark ? "border-ink bg-ink" : `border-line ${plain ? "bg-card" : "bg-sand"}`}`}
    >
      <Text className={`font-label text-[11px] leading-4 ${dark ? "text-white" : "text-ink"}`}>{title}</Text>
    </Pressable>
  );
}

type Planned = { todo: Todo; at: Date };

function TodoAlert({ todo, at, now }: Planned & { now: Date }) {
  const router = useRouter();
  const snooze = useTodos((state) => state.snooze);
  const later = useMutation({ mutationFn: () => snooze(todo.id) });
  const alarm = todo.alert.mode === "alarm";
  const coin = COINS[todo.currency];
  const kind = at <= now ? "Due" : alarm ? "Alarm" : "Reminder";
  return (
    <View className={`gap-2 p-3 ${CARD}`}>
      <View className="flex-row items-center justify-between gap-2">
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => router.push({ pathname: "/todos/[id]/ring", params: { id: todo.id } })}
          className="flex-1 flex-row items-center gap-2 active:opacity-70"
        >
          {alarm ? (
            <Tile icon="alarm-clock" color="#D97706" soft="bg-strength-soft" />
          ) : (
            <Tile icon={coin.icon} color={coin.color} soft={coin.soft} />
          )}
          <Text numberOfLines={1} className={`flex-1 text-ink ${TYPE.title}`}>
            {todo.title}
          </Text>
        </Pressable>
        <CoinPill currency={todo.currency} points={todo.points} look="code" />
      </View>
      <View className="flex-row items-center justify-between gap-1">
        <Text className="flex-1 font-code-soft text-[12px] leading-[18px] text-ink-soft">
          {dayText(at, now)} {timeText(at)} · {kind}
        </Text>
        <View className="flex-row items-center gap-1">
          {/* A repeating reminder cannot move for one day only before it has rung. */}
          {todo.alert.repeat === "once" ? <CardButton title="Snooze" onPress={() => later.mutate()} /> : null}
          <CardButton
            title="Edit"
            dark={alarm}
            plain
            onPress={() => router.push({ pathname: "/todos/schedule", params: { id: todo.id } })}
          />
        </View>
      </View>
      {later.isError ? <ErrorText>{messageOf(later.error)}</ErrorText> : null}
    </View>
  );
}

function UpdateRow({
  tile,
  title,
  text,
  right,
  onPress,
}: {
  tile: ReactNode;
  title: string;
  text: string;
  right?: ReactNode;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "text"}
      disabled={!onPress}
      onPress={onPress}
      className={`flex-row items-center justify-between gap-2 p-3 active:opacity-70 ${CARD}`}
    >
      <View className="flex-1 flex-row items-center gap-2">
        {tile}
        <View className="flex-1">
          <Text className={`text-ink ${TYPE.title}`}>{title}</Text>
          <Text className={`text-ink-soft ${TYPE.note}`}>{text}</Text>
        </View>
      </View>
      {right}
    </Pressable>
  );
}

const UnreadDot = ({ color }: { color: string }) => (
  <View accessibilityLabel="New" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
);

/** What the server knows: the agent, water, the streak and the latest coins. */
function Updates({ me, filter }: { me: Me; filter: Filter }) {
  const router = useRouter();
  const { read, markRead } = useReadAlerts();
  const streakSaver = useAlertSettings((state) => state.streakSaver);
  const { targetGlasses } = useWaterToday(me.water.glasses);
  const { recap, agent, water } = me;
  const healthLeft = Math.max(0, water.cap - water.glasses);
  const shows = (...groups: Array<Filter>) => filter === "all" || groups.includes(filter);
  const { recapKey, waterKey } = updateKeys(me);

  return (
    <>
      {shows("agent") && agent.working ? (
        <UpdateRow
          tile={<Tile icon="square-terminal" color="#2F54EB" soft="bg-mind-soft" />}
          title="Claude Code working"
          text={
            me.priceMultiplier > 1
              ? `App time costs ${me.priceMultiplier}x until it stops`
              : `On ${agent.laptop ?? "your laptop"}`
          }
        />
      ) : null}
      {shows("agent") && recap && recapKey ? (
        <UpdateRow
          tile={<Tile icon="square-terminal" color="#2F54EB" soft="bg-mind-soft" />}
          title="Claude Code finished run"
          text={`${minutesText(recap.seconds)} · ${recap.earned} coins earned`}
          right={read.includes(recapKey) ? null : <UnreadDot color="#2F54EB" />}
          onPress={() => {
            markRead([recapKey]);
            router.push("/agent-finished");
          }}
        />
      ) : null}
      {filter === "agent" && !agent.working && !recap ? (
        <Text className={`py-4 text-center text-ink-soft ${TYPE.body}`}>
          {me.laptops.length > 0
            ? "Your laptop agent has not run yet."
            : "Pair your laptop to see its runs here."}
        </Text>
      ) : null}
      {shows("upcoming") ? (
        <UpdateRow
          tile={<Tile icon="droplet" color="#0D9488" soft="bg-health-soft" />}
          title={healthLeft > 0 ? `Hydration Check · +${WATER_REWARD} Health` : "Hydration Check"}
          text={`${water.glasses}/${targetGlasses} glasses · ${healthLeft > 0 ? `+${healthLeft} left` : "All Health earned"}`}
          right={healthLeft === 0 || read.includes(waterKey) ? null : <UnreadDot color="#0D9488" />}
          onPress={() => {
            markRead([waterKey]);
            router.push("/water");
          }}
        />
      ) : null}
      {shows("alarms") && streakSaver ? (
        <UpdateRow
          tile={<Tile icon="flame" color="#D97706" soft="bg-strength-soft" />}
          title={`${streakTime()} Streak Saver`}
          text={`${streakTime()} reminder · ${me.streak}d streak`}
          right={<Text className="font-code-soft text-[11px] leading-4 text-ink-soft">{streakTime()}</Text>}
          onPress={() => router.push("/settings/notifications")}
        />
      ) : null}
      {filter === "all"
        ? me.recent.map(({ id, reason, currency, amount }) => (
            <UpdateRow
              key={id}
              tile={
                <Tile icon={EARNED[reason].icon} color={COINS[currency].color} soft={COINS[currency].soft} />
              }
              title={EARNED[reason].title}
              text="Added to your coins"
              right={<CoinPill currency={currency} points={amount} look="code" />}
            />
          ))
        : null}
    </>
  );
}

const updateKeys = (me: Me) => ({
  recapKey: me.recap ? `agent-${me.recap.endedAt}` : undefined,
  waterKey: `water-${me.today}`,
});

export default function NotificationsScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const todos = useTodos((state) => state.todos);
  const { data: me, isError, error, refetch, isFetching } = useMe();
  const markRead = useReadAlerts((state) => state.markRead);
  const now = new Date(useNow());

  const planned = todos
    .filter(({ doneAt }) => doneAt === null)
    .flatMap((todo): Array<Planned> => {
      const at = nextReminder(todo, now);
      return at ? [{ todo, at }] : [];
    })
    .toSorted((a, b) => a.at.getTime() - b.at.getTime());
  const matching = filter === "alarms" ? planned.filter(({ todo }) => todo.alert.mode === "alarm") : planned;
  const shown = filter === "all" ? matching.slice(0, SHOWN_IN_ALL) : matching;

  return (
    <Page padding={16} gap={12}>
      <View className="gap-2">
        <PageHeader
          size="small"
          title="Notifications & Alerts"
          centered
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !me }}
              disabled={!me}
              hitSlop={11}
              onPress={() => {
                if (me) {
                  const { recapKey, waterKey } = updateKeys(me);
                  markRead(recapKey ? [recapKey, waterKey] : [waterKey]);
                }
              }}
              className="rounded-full border border-line bg-card px-2 py-1 active:opacity-70"
            >
              <Text className="font-label text-[11px] leading-4 text-mind">Mark all read</Text>
            </Pressable>
          }
        />
        <View className="flex-row gap-1" accessibilityRole="radiogroup" accessibilityLabel="Show">
          {FILTER_KEYS.map((key) => (
            <ChoicePill
              key={key}
              label={FILTERS[key]}
              selected={filter === key}
              idle="bg-card"
              idleText="text-ink-soft"
              onPress={() => setFilter(key)}
            />
          ))}
        </View>
      </View>

      {filter === "agent" ? null : (
        <View className="gap-2">
          <View className="flex-row items-center justify-between">
            <Text accessibilityRole="header" className={`text-ink-soft ${TYPE.label}`}>
              Upcoming Scheduled Alerts
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Show all ${matching.length} scheduled`}
              disabled={filter !== "all"}
              hitSlop={16}
              onPress={() => setFilter("upcoming")}
            >
              <Text className="font-code text-[11px] leading-4 text-mind">{matching.length} scheduled</Text>
            </Pressable>
          </View>
          {shown.map(({ todo, at }) => (
            <TodoAlert key={todo.id} todo={todo} at={at} now={now} />
          ))}
          {shown.length === 0 ? (
            <View className={`items-center gap-3 p-4 ${CARD}`}>
              <Text className={`text-center text-ink-soft ${TYPE.note}`}>
                {filter === "alarms" ? "No priority alarms planned." : "No to-do reminders planned."}
              </Text>
              <CardButton title="Add a to-do" dark onPress={() => router.push("/todos/new")} />
            </View>
          ) : null}
        </View>
      )}

      <View className="gap-2">
        <Text accessibilityRole="header" className={`text-ink-soft ${TYPE.label}`}>
          Habit & Agent Updates
        </Text>
        {me ? (
          <Updates me={me} filter={filter} />
        ) : isError ? (
          <View className="gap-3 py-2">
            <ErrorText>{messageOf(error)}</ErrorText>
            <Button title="Try again" kind="secondary" busy={isFetching} onPress={() => void refetch()} />
          </View>
        ) : (
          <ActivityIndicator color="#111318" className="py-6" />
        )}
      </View>

      <View className="flex-1 justify-end">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/settings/notifications")}
          className="min-h-12 flex-row items-center justify-between gap-2 rounded-[20px] border border-line bg-card p-3 active:opacity-70"
        >
          <View className="flex-row items-center gap-2">
            <Icon name="sliders-horizontal" />
            <Text className={`text-ink ${TYPE.labelLarge}`}>Alert & Notification Settings</Text>
          </View>
          <Icon name="chevron-right" color="#5A6070" />
        </Pressable>
      </View>
    </Page>
  );
}
