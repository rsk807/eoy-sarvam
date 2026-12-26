import { useRouter } from "expo-router";
import LottieView from "lottie-react-native";
import type { ReactNode } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { AgentDot } from "@/agent-dot";
import { getSecondsLeft } from "@/blocker";
import { BookCover } from "@/book-cover";
import { CARD, RoundButton, TYPE } from "@/design";
import { longestBreak, messageOf, useMe } from "@/me";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { Fill, Pop, Rise, RollingNumber } from "@/motion";
import { useBooks, useShelf } from "@/reading";
import { FOCUS_TARGET, READING_REWARD } from "@/rewards";
import { Scene } from "@/scene";
import { APPS, useSettings } from "@/settings";
import { TabPage } from "@/tab-bar";
import { clockText, useEverySecond } from "@/time";
import { useTodos } from "@/todos";
import { COINS, ErrorText, Icon, SmallButton } from "@/ui";
import { glassesText, useDrink, useTargetGlasses } from "@/water";

import streakFire from "../../../assets/streak-fire.json";

const DAY_MS = 24 * 60 * 60_000;
const TABULAR = { fontVariant: ["tabular-nums" as const] };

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

/** The size of a book cover. */
const ART = { width: 104, height: 156 };

type Suggestion = {
  art: ReactNode;
  note: string;
  title: string;
  action: string;
  onPress: () => void;
};

/** The book they are reading, or one to start with. */
const useSuggestion = (): Suggestion | undefined => {
  const router = useRouter();
  const shelf = useShelf();
  const [resume] = shelf.data?.reading ?? [];
  const books = useBooks(undefined, "");
  const pick = books.data?.pages[0]?.books[0];

  // Otherwise a second suggestion would replace the first one while they are reaching for it.
  if (shelf.isLoading || (!resume && books.isLoading)) {
    return undefined;
  }
  if (resume) {
    return {
      art: <BookCover {...resume} />,
      note: "Keep reading",
      title: resume.title,
      action: "Read",
      onPress: () => router.navigate({ pathname: "/read/[id]", params: { id: resume.chapterId } }),
    };
  }
  return {
    art: pick ? (
      <BookCover {...pick} />
    ) : (
      <View className="flex-1 items-center justify-center bg-mind-soft">
        <Icon name="book-open" size={32} color="mind" />
      </View>
    ),
    note: "Next up",
    title: `Read a chapter for ${READING_REWARD}\u00A0Mind`,
    action: "Read",
    onPress: () =>
      pick
        ? router.navigate({ pathname: "/read/book/[bookId]", params: { bookId: pick.id } })
        : router.navigate("/read"),
  };
};

/** Ends the lock when there are coins for it. */
function BreakButton({ me }: { me: Me }) {
  const router = useRouter();
  const nothingLocked = useSettings(({ unguarded }) => unguarded.length === APPS.length);
  const secondsLeft = useEverySecond(getSecondsLeft);
  if (nothingLocked) {
    return <SmallButton outline title="Lock apps" onPress={() => router.navigate("/profile")} />;
  }
  if (secondsLeft > 0) {
    return (
      <SmallButton
        outline
        title={`${clockText(secondsLeft)} left`}
        label="Shows your break"
        onPress={() => router.navigate("/unlocked")}
      />
    );
  }
  if (longestBreak(me) === undefined) {
    return (
      <SmallButton
        outline
        title="Earn more"
        label="Shows every way to earn coins"
        onPress={() => router.navigate("/quick-add")}
      />
    );
  }
  return (
    <SmallButton outline title="Unlock" label="Buy break time" onPress={() => router.navigate("/buy")} />
  );
}

function NextUp({ me }: { me: Me }) {
  const suggestion = useSuggestion();
  if (!suggestion) {
    return <View style={{ height: ART.height }} />;
  }
  const { art, note, title, action, onPress } = suggestion;
  return (
    <Rise order={3}>
      <View className="flex-row items-center gap-5">
        <Pressable accessible={false} onPress={onPress} className="active:opacity-80">
          <View
            className="overflow-hidden rounded-lg bg-sand"
            style={[ART, { transform: [{ rotate: "-3deg" }], boxShadow: "0 12px 28px rgba(0, 0, 0, 0.35)" }]}
          >
            {art}
          </View>
        </Pressable>
        <View className="flex-1">
          <Text className="font-note text-[14px] leading-5 text-scene-soft" style={TABULAR}>
            {note}
          </Text>
          <Text numberOfLines={3} className={`mt-0.5 text-ink ${TYPE.headline}`}>
            {title}
          </Text>
          <View className="mt-3 flex-row flex-wrap gap-2">
            <SmallButton title={action} label={`${action}, ${title}`} onPress={onPress} />
            <BreakButton me={me} />
          </View>
        </View>
      </View>
    </Rise>
  );
}

/** What they drank today and how much of the goal is left. */
function WaterCard({ glasses }: { glasses: number }) {
  const target = useTargetGlasses();
  const { drink, isPending, error } = useDrink();
  const left = Math.max(0, target - glasses);
  return (
    <View className={`flex-1 gap-2 p-3 ${CARD}`}>
      <View className="flex-row items-center justify-between">
        <View className={`h-9 w-9 items-center justify-center rounded-2xl ${COINS.health.soft}`}>
          <Icon name={COINS.health.icon} color={COINS.health.color} />
        </View>
        <RoundButton
          icon="plus"
          label="Add a glass of water"
          onPress={() => (isPending ? undefined : drink())}
        />
      </View>
      <View accessible>
        <Text numberOfLines={1} className={`text-ink ${TYPE.title}`} style={TABULAR}>
          {glasses} of {target} glasses
        </Text>
        <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`} style={TABULAR}>
          {left > 0 ? `${left} left, ${glassesText(left)}` : "Goal reached"}
        </Text>
      </View>
      <View className="h-1.5 overflow-hidden rounded-full bg-sand">
        <Fill value={glasses / target} color="bg-health" />
      </View>
      {error ? <ErrorText>{messageOf(error)}</ErrorText> : null}
    </View>
  );
}

/** How many to-dos are left today, and the first of them. */
const describeTodos = ({ data, isError }: ReturnType<typeof useTodos>) => {
  if (!data) {
    return { title: "To-dos", note: isError ? "Couldn't load them" : "Loading", done: 0 };
  }
  const { today, todos } = data;
  const doneToday = todos.filter(({ doneOn }) => doneOn === today).length;
  const open = todos.filter(({ doneOn }) => !doneOn);
  const due = open.filter((todo) => todo.due <= today);
  const all = due.length + doneToday;
  const done = all > 0 ? doneToday / all : 0;
  const [first] = due;
  if (first) {
    return { title: `${due.length} to-do${due.length === 1 ? "" : "s"} left`, note: first.title, done };
  }
  if (doneToday > 0) {
    return { title: "All done today", note: `${doneToday} finished`, done };
  }
  return {
    title: "Nothing due today",
    note: open.length > 0 ? `${open.length} coming up` : "Add one",
    done,
  };
};

function TodosCard() {
  const router = useRouter();
  const todos = useTodos();
  const { title, note, done } = describeTodos(todos);
  const empty = todos.data?.todos.every(({ doneOn }) => doneOn) ?? false;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${note}`}
      onPress={() => router.navigate(empty ? "/todo/new" : "/tasks")}
      className={`flex-1 gap-2 p-3 active:opacity-70 ${CARD}`}
    >
      <View className="h-12 flex-row items-center justify-between">
        <View className={`h-9 w-9 items-center justify-center rounded-2xl ${COINS.mind.soft}`}>
          <Icon name="list-todo" color={COINS.mind.color} />
        </View>
        <Icon name={empty ? "plus" : "arrow-right"} color="ink-soft" />
      </View>
      <View>
        <Text numberOfLines={1} className={`text-ink ${TYPE.title}`} style={TABULAR}>
          {title}
        </Text>
        <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`}>
          {note}
        </Text>
      </View>
      <View className="h-1.5 overflow-hidden rounded-full bg-sand">
        <Fill value={done} color="bg-mind" />
      </View>
    </Pressable>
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
      <View className="gap-5">
        <Rise order={2} className="flex-row gap-3">
          <WaterCard glasses={me.water.glasses} />
          <TodosCard />
        </Rise>
        <NextUp me={me} />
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
