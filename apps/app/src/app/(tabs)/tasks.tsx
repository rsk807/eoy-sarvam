import { useLocalSearchParams, useRouter } from "expo-router";
import type { Href } from "expo-router";
import { Text, View } from "react-native";

import { SoonPill } from "@/coins";
import { CARD, TYPE } from "@/design";
import { messageOf, useMe } from "@/me";
import type { Currency, Me } from "@/me";
import { QueryGate } from "@/me-gate";
import { Fill, Rise } from "@/motion";
import { useShelf } from "@/reading";
import { CALL_MINUTES, CALL_REWARD, GYM_REWARD, READING_REWARD, SKILL_REWARD, WATER_REWARD } from "@/rewards";
import { Segmented } from "@/segmented";
import { TabPage } from "@/tab-bar";
import { TodoList } from "@/todo-list";
import { useTodos } from "@/todos";
import { COINS, ErrorText, Icon, SmallButton } from "@/ui";
import type { IconName } from "@/ui";
import { useDrink } from "@/water";

function WaterCard({ water: { glasses, cap } }: { water: Me["water"] }) {
  const { drink, isPending, error } = useDrink();
  return (
    <Rise order={1} className="gap-2 py-2">
      <View className={`flex-row items-center gap-5 p-5 ${CARD}`}>
        <View
          accessible={false}
          className="h-[104px] w-[72px] overflow-hidden rounded-b-2xl rounded-t border-[3px] border-t-0 border-ink"
        >
          <Fill value={glasses / cap} color="bg-health" upright />
        </View>
        <View className="flex-1 items-start">
          <Text accessibilityRole="header" className="font-title text-[18px] leading-6 text-ink">
            Water
          </Text>
          <Text
            accessibilityLiveRegion="polite"
            className={`mb-3 text-ink-soft ${TYPE.note}`}
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {glasses <= cap ? `${glasses} of ${cap} glasses count today` : `${glasses} glasses today`}
          </Text>
          <SmallButton
            title={glasses < cap ? `Glass, +${WATER_REWARD} Health` : "Glass"}
            label="Add 1 glass"
            icon="plus"
            busy={isPending}
            onPress={() => drink()}
          />
        </View>
      </View>
      {error ? <ErrorText>{messageOf(error)}</ErrorText> : null}
    </Rise>
  );
}

function HabitCard({
  order,
  title,
  note,
  icon,
  currency,
  to,
}: {
  order: number;
  title: string;
  note: string;
  icon: IconName;
  currency: Currency;
  /** Missing until the habit has a screen, and then it is shown as coming soon. */
  to?: Href;
}) {
  const router = useRouter();
  const coin = COINS[currency];
  return (
    <Rise order={order}>
      <View className={`flex-row items-center gap-3 p-4 ${CARD}`}>
        <View className={`h-11 w-11 items-center justify-center rounded-2xl ${coin.soft}`}>
          <Icon name={icon} color={coin.color} />
        </View>
        <View className="flex-1">
          <Text className="font-strong text-[15px] leading-[22px] text-ink">{title}</Text>
          <Text className={`text-ink-soft ${TYPE.note}`}>{note}</Text>
        </View>
        {to === undefined ? (
          <SoonPill />
        ) : (
          <SmallButton title="Start" label={`Start ${title}`} onPress={() => router.navigate(to)} />
        )}
      </View>
    </Rise>
  );
}

function Habits({ water }: { water: Me["water"] }) {
  const read = useShelf().data?.chaptersToday;
  return (
    <>
      <Rise className="gap-1">
        <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
          Earn break time
        </Text>
        <Text className={`text-ink-soft ${TYPE.body}`}>Do something real, get minutes back</Text>
      </Rise>
      <WaterCard water={water} />
      <HabitCard
        order={2}
        title="Read a book"
        note={`+${READING_REWARD} Mind a chapter${read ? `, ${read} today` : ""}`}
        icon="book-open"
        currency="mind"
        to="/read"
      />
      <HabitCard
        order={3}
        title="Learn a skill"
        note={`+${SKILL_REWARD} Mind, 2 min lesson`}
        icon="graduation-cap"
        currency="mind"
      />
      <HabitCard
        order={4}
        title="Hit the gym"
        note={`+${GYM_REWARD} Strength, verified workout`}
        icon="dumbbell"
        currency="strength"
      />
      <HabitCard
        order={5}
        title="Call family"
        note={`+${CALL_REWARD} Charisma, ${CALL_MINUTES} min or longer`}
        icon="phone"
        currency="charisma"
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
