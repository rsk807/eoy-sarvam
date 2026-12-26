import { useRouter } from "expo-router";
import LottieView from "lottie-react-native";
import type { ReactNode } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { AgentDot } from "@/agent-dot";
import { getSecondsLeft } from "@/blocker";
import { BookCover } from "@/book-cover";
import { useColor } from "@/colors";
import { TYPE } from "@/design";
import { longestBreak, messageOf, useMe } from "@/me";
import type { Currency, Me } from "@/me";
import { MeGate } from "@/me-gate";
import { Fill, Pop, Rise, RollingNumber } from "@/motion";
import { useBooks, useShelf } from "@/reading";
import { FOCUS_TARGET, READING_REWARD, WATER_REWARD } from "@/rewards";
import { Scene } from "@/scene";
import { APPS, useSettings } from "@/settings";
import { TabPage } from "@/tab-bar";
import { clockText, useEverySecond } from "@/time";
import { useTodos } from "@/todos";
import { COINS, ErrorText, Icon, SmallButton } from "@/ui";
import type { IconName } from "@/ui";
import { useDrink } from "@/water";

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

/** The size of a book cover, so every kind of suggestion takes the same space. */
const ART = { width: 104, height: 156 };

/** A sheet of paper for a to-do, in the place where a book has its cover. */
function TodoArt({ currency }: { currency: Currency }) {
  const { icon, color } = COINS[currency];
  return (
    <View className="flex-1 justify-between p-3.5" style={{ backgroundColor: useColor(color) }}>
      <Icon name={icon} size={30} color="on-ink" />
      <View className="gap-2 opacity-60">
        <View className="h-1.5 rounded-full bg-on-ink" />
        <View className="h-1.5 rounded-full bg-on-ink" />
        <View className="h-1.5 w-3/5 rounded-full bg-on-ink" />
      </View>
    </View>
  );
}

function GlassArt({ filled }: { filled: number }) {
  return (
    <View className="flex-1 overflow-hidden rounded-b-3xl rounded-t-md border-[3px] border-t-0 border-ink bg-card/40">
      <Fill value={filled} color="bg-health" upright />
    </View>
  );
}

type Suggestion = {
  art: ReactNode;
  /** Water stands upright. Paper and books lie at an angle. */
  upright?: boolean;
  note: string;
  title: string;
  action: string;
  icon?: IconName;
  busy?: boolean;
  onPress: () => void;
};

/** A to-do that is due, then today's first chapter, then water while it still pays, then more reading. */
const useSuggestion = (me: Me) => {
  const router = useRouter();
  const todos = useTodos();
  const shelf = useShelf();
  const { drink, isPending, error } = useDrink();
  const [resume] = shelf.data?.reading ?? [];
  const books = useBooks(undefined, "");
  const pick = books.data?.pages[0]?.books[0];

  const suggest = (): Suggestion | undefined => {
    // Otherwise a second suggestion would replace the first one while they are reaching for it.
    if (todos.isLoading || shelf.isLoading || (!resume && books.isLoading)) {
      return undefined;
    }
    const today = todos.data?.today ?? me.today;
    const due = todos.data?.todos.find((todo) => !todo.doneOn && todo.due <= today);
    if (due) {
      return {
        art: <TodoArt currency={due.currency} />,
        note: due.due < today ? "Late" : "Due today",
        title: due.title,
        action: "Open",
        onPress: () => router.navigate({ pathname: "/todo/[id]", params: { id: due.id } }),
      };
    }
    const { glasses, cap } = me.water;
    if (glasses < cap && (shelf.data === undefined || shelf.data.chaptersToday > 0)) {
      return {
        art: <GlassArt filled={glasses / cap} />,
        upright: true,
        note: `${glasses} of ${cap} glasses`,
        title: `Drink water for ${WATER_REWARD}\u00A0Health`,
        action: "Glass",
        icon: "plus",
        busy: isPending,
        onPress: () => drink(),
      };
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
  return { suggestion: suggest(), error };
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
  const { suggestion, error } = useSuggestion(me);
  if (!suggestion) {
    return <View style={{ height: ART.height }} />;
  }
  const { art, upright = false, note, title, action, icon, busy = false, onPress } = suggestion;
  return (
    <Rise order={3} className="gap-3">
      <View className="flex-row items-center gap-5">
        <Pressable accessible={false} disabled={busy} onPress={onPress} className="active:opacity-80">
          <View
            className={upright ? "" : "overflow-hidden rounded-lg bg-sand"}
            style={[
              ART,
              upright
                ? undefined
                : { transform: [{ rotate: "-3deg" }], boxShadow: "0 12px 28px rgba(0, 0, 0, 0.35)" },
            ]}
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
            <SmallButton
              title={action}
              label={`${action}, ${title}`}
              busy={busy}
              onPress={onPress}
              {...(icon && { icon })}
            />
            <BreakButton me={me} />
          </View>
        </View>
      </View>
      {error ? (
        <View className="rounded-2xl bg-card p-3">
          <ErrorText>{messageOf(error)}</ErrorText>
        </View>
      ) : null}
    </Rise>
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
      <NextUp me={me} />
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
