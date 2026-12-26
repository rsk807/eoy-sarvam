import { useLocalSearchParams, useRouter } from "expo-router";
import type { Href } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { CoinPill, SoonPill } from "@/coins";
import { CARD, TYPE } from "@/design";
import { messageOf, useMe } from "@/me";
import type { Currency, Me } from "@/me";
import { QueryGate } from "@/me-gate";
import { useShelf } from "@/reading";
import { CALL_MINUTES, CALL_REWARD, GYM_REWARD, READING_REWARD, SKILL_REWARD, WATER_REWARD } from "@/rewards";
import { Segmented } from "@/segmented";
import { TabPage } from "@/tab-bar";
import { TodoList } from "@/todo-list";
import { useTodos } from "@/todos";
import { COINS, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";
import { useDrink } from "@/water";

function WaterStrip({ water: { glasses, cap } }: { water: Me["water"] }) {
  const { drink, isPending, error } = useDrink();
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between gap-3 rounded-[20px] border border-health bg-health-soft px-4 py-3">
        <View className="flex-1 flex-row items-center gap-2">
          <View className="h-9 w-9 items-center justify-center rounded-2xl bg-card">
            <Icon name="droplet" color={COINS.health.color} />
          </View>
          <View className="flex-1">
            <Text className={`text-ink ${TYPE.title}`}>
              {glasses < cap ? `Water Log · +${WATER_REWARD} Health` : "Water Log"}
            </Text>
            <Text className={`text-ink-soft ${TYPE.note}`} style={{ fontVariant: ["tabular-nums"] }}>
              {glasses <= cap
                ? `${glasses} of ${cap} glasses logged today`
                : `${glasses} glasses logged today`}
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isPending, busy: isPending }}
          disabled={isPending}
          hitSlop={8}
          onPress={() => drink()}
          className={`h-9 justify-center rounded-full bg-ink px-3 active:opacity-80 ${isPending ? "opacity-50" : ""}`}
        >
          <Text className={`text-white ${TYPE.label}`}>+1 Glass</Text>
        </Pressable>
      </View>
      {error ? <ErrorText>{messageOf(error)}</ErrorText> : null}
    </View>
  );
}

type Habit = {
  title: string;
  icon: IconName;
  currency: Currency;
  points: number;
  note?: string | undefined;
  /** Missing until the habit has a screen, and then it is shown as coming soon. */
  to?: Href;
};

function HabitCard({ title, icon, currency, points, note, to }: Habit) {
  const router = useRouter();
  const coin = COINS[currency];
  return (
    <View className={`flex-row items-center justify-between gap-3 p-4 ${CARD}`}>
      <View className="flex-1 flex-row items-center gap-3">
        <View className={`h-12 w-12 items-center justify-center rounded-2xl ${coin.soft}`}>
          <Icon name={icon} size={24} color={coin.color} />
        </View>
        <View className="flex-1 gap-1">
          <Text className={`text-ink ${TYPE.title}`}>{title}</Text>
          <View className="flex-row flex-wrap items-center gap-2">
            <CoinPill currency={currency} points={points} />
            {note === undefined ? null : <Text className={`text-ink-soft ${TYPE.note}`}>{note}</Text>}
          </View>
        </View>
      </View>
      {to === undefined ? (
        <SoonPill />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Start ${title}`}
          hitSlop={4}
          onPress={() => router.navigate(to)}
          className="h-10 justify-center rounded-full bg-ink px-4 active:opacity-80"
        >
          <Text className={`text-white ${TYPE.label}`}>Start</Text>
        </Pressable>
      )}
    </View>
  );
}

function Habits({ water }: { water: Me["water"] }) {
  const read = useShelf().data?.chaptersToday;
  return (
    <>
      <View className="gap-1">
        <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
          Earn Focus Currency
        </Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>Complete real-world habits to unlock break time.</Text>
      </View>
      <WaterStrip water={water} />
      <HabitCard
        title="Read a Book"
        icon="book-open"
        currency="mind"
        points={READING_REWARD}
        note={read ? `${read} ${read === 1 ? "chapter" : "chapters"} today` : undefined}
        to="/read"
      />
      <HabitCard
        title="Learn a Skill Quiz"
        icon="graduation-cap"
        currency="mind"
        points={SKILL_REWARD}
        note="2 min lesson"
      />
      <HabitCard
        title="Hit the Gym"
        icon="dumbbell"
        currency="strength"
        points={GYM_REWARD}
        note="Verified workout"
      />
      <HabitCard
        title="Call Family"
        icon="phone"
        currency="charisma"
        points={CALL_REWARD}
        note={`${CALL_MINUTES}+ min call`}
      />
    </>
  );
}

const VIEWS = [
  { id: "habits", label: "Habits" },
  { id: "todos", label: "To-Dos" },
] as const;

export default function TasksScreen() {
  const router = useRouter();
  const { view = "habits" } = useLocalSearchParams<{ view?: "habits" | "todos" }>();
  const todos = useTodos();
  const me = useMe();
  const refresh = async () => {
    await (view === "todos" ? todos : me).refetch();
  };
  return (
    <TabPage onRefresh={refresh}>
      <Segmented options={VIEWS} value={view} onChange={(next) => router.setParams({ view: next })} />
      {view === "todos" ? (
        <TodoList query={todos} />
      ) : (
        <QueryGate query={me}>{(data) => <Habits water={data.water} />}</QueryGate>
      )}
    </TabPage>
  );
}
