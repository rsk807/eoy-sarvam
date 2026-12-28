import { useRouter } from "expo-router";
import type { TFunction } from "i18next";
import LottieView from "lottie-react-native";
import { useRef, useState } from "react";
import type { ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import { useUniwind } from "uniwind";

import { AgentDot } from "@/agent-dot";
import { getSecondsLeft } from "@/blocker";
import { longestBreak } from "@/break-price";
import { CARD, RoundButton, TYPE } from "@/design";
import { weekdayText } from "@/i18n/format";
import { Marquee } from "@/marquee";
import { useMe } from "@/me";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { Fill, MotionView, Pop, Rise, RollingNumber } from "@/motion";
import { FOCUS_TARGET } from "@/rewards";
import { Scene } from "@/scene";
import { useLanguage } from "@/settings";
import { closeness } from "@/sliding-pill";
import { useSuggestion, useWeekSuggestion } from "@/suggestion";
import type { Suggestion } from "@/suggestion";
import { TabPage } from "@/tab-bar";
import { clockText, useEverySecond } from "@/time";
import { useTodos } from "@/todos";
import { useStop } from "@/tour-stops";
import { COINS, Icon, SmallButton } from "@/ui";
import { useGlassWait, useGlassesText, useTargetGlasses } from "@/water";
import { cardPlace } from "@/water-float";
import { WaterTank, useWater } from "@/water-scene";

import streakFire from "../../../assets/streak-fire.json";

const DAY_MS = 24 * 60 * 60_000;
const TABULAR = { fontVariant: ["tabular-nums" as const] };

const focusMinutes = (me: Me) => Math.floor(me.agent.secondsToday / 60);

function Header({ me }: { me: Me }) {
  const { t } = useTranslation();
  const router = useRouter();
  const status = me.agent.working
    ? "common.agentWorking"
    : me.laptops.length > 0
      ? "home.agentIdle"
      : "home.noLaptop";
  const costsMore = me.priceMultiplier > 1;
  return (
    <View className="flex-row items-center justify-between gap-2">
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t("home.agentHint")}
        disabled={me.recap === null}
        onPress={() => router.navigate("/agent-finished")}
        className="min-h-[48px] flex-1 flex-row items-center gap-2 active:opacity-60"
      >
        <AgentDot working={me.agent.working} size={8} />
        <View className="flex-1">
          <Text numberOfLines={costsMore ? 1 : 2} className="font-note text-[14px] leading-5 text-ink">
            {t(status)}
          </Text>
          {costsMore ? (
            <Text numberOfLines={1} className="font-note text-[14px] leading-5 text-ink-soft">
              {t("home.breaksCostMore", { times: me.priceMultiplier })}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <View
        accessible
        accessibilityLabel={t("common.streak", { count: me.streak })}
        className="flex-row items-center gap-1"
      >
        {/* The drawing has wide empty edges, which the margin takes back. */}
        <LottieView source={streakFire} autoPlay loop style={{ width: 38, height: 38, margin: -9 }} />
        <Text className="font-code text-[15px] leading-5 text-ink">{me.streak}</Text>
      </View>
    </View>
  );
}

/** The digits get smaller than this only when the page scrolls instead. */
const SMALLEST_CLOCK = 56;

/** The minutes the agent worked today while the apps were blocked. The digits take the height that is left. */
function Clock({ me, onTooSmall }: { me: Me; onTooSmall: () => void }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const { width } = useWindowDimensions();
  const [size, setSize] = useState(0);
  return (
    <View className="shrink items-center">
      <Text accessibilityRole="header" className="font-note text-[16px] leading-6 text-ink">
        {weekdayText(me.today, language)} {Number(me.today.slice(8))}
      </Text>
      {/* The font leaves room above and below the digits, which the margin takes back. */}
      <View
        className="shrink justify-center"
        style={{ height: Math.min(120, width * 0.32), minHeight: SMALLEST_CLOCK }}
        onLayout={({ nativeEvent }) => {
          const { height } = nativeEvent.layout;
          setSize(height);
          if (height <= SMALLEST_CLOCK) {
            onTooSmall();
          }
        }}
      >
        {size > 0 ? (
          <View style={{ marginVertical: size * -0.1 }}>
            <RollingNumber value={focusMinutes(me)} rollIn size={size} className="font-headline text-ink" />
          </View>
        ) : null}
      </View>
      <Text className="font-note text-[16px] leading-6 text-ink">
        {t("home.minutesSaved", { target: FOCUS_TARGET })}
      </Text>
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
  const { t } = useTranslation();
  const language = useLanguage();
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
              accessibilityLabel={`${weekdayText(day, language)}, ${t(active ? "common.taskDone" : "common.noTask")}`}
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
/** The space beside a tab page. */
const PAGE_PADDING = 16;
const SHADOW = 40;

/** Ends the lock when there are coins for it. */
function BreakButton({ me }: { me: Me }) {
  const { t } = useTranslation();
  const router = useRouter();
  const secondsLeft = useEverySecond(getSecondsLeft);
  if (secondsLeft > 0) {
    return (
      <SmallButton
        outline
        title={t("common.timeLeft", { time: clockText(secondsLeft) })}
        label={t("home.showsBreak")}
        onPress={() => router.navigate("/unlocked")}
      />
    );
  }
  if (longestBreak(me) === undefined) {
    return (
      <SmallButton
        outline
        title={t("home.earnMore")}
        label={t("home.earnMoreLabel")}
        onPress={() => router.navigate("/quick-add")}
      />
    );
  }
  return (
    <SmallButton
      outline
      title={t("common.unlock")}
      label={t("home.buyBreak")}
      onPress={() => router.navigate("/buy")}
    />
  );
}

function SuggestionRow({ suggestion, me }: { suggestion: Suggestion; me: Me }) {
  const { art, artSize = ART, note, title, action, onPress } = suggestion;
  return (
    <View className="flex-row items-center gap-5">
      <Pressable accessible={false} onPress={onPress} className="active:opacity-80">
        <View
          className="overflow-hidden rounded-lg bg-sand"
          style={[
            artSize,
            { transform: [{ rotate: "-3deg" }], boxShadow: "0 12px 28px rgba(0, 0, 0, 0.35)" },
          ]}
        >
          {art}
        </View>
      </Pressable>
      <View className="flex-1">
        <Text className="font-note text-[14px] leading-5 text-scene-soft" style={TABULAR}>
          {note}
        </Text>
        <Marquee className={`mt-0.5 text-ink ${TYPE.headline}`}>{title}</Marquee>
        <View className="mt-3 flex-row flex-wrap gap-2">
          <SmallButton title={action} label={`${action}, ${title}`} onPress={onPress} />
          <BreakButton me={me} />
        </View>
      </View>
    </View>
  );
}

function Dot({ position, slot }: { position: SharedValue<number>; slot: number }) {
  const style = useAnimatedStyle(() => ({ opacity: closeness(position, slot) }));
  return (
    <View className="h-1.5 w-1.5 overflow-hidden rounded-full bg-ink/25">
      <MotionView style={style} className="flex-1 bg-ink" />
    </View>
  );
}

/** Two suggestions side by side. A screen reader reaches both without a swipe. */
function Pager({ suggestions, start, me }: { suggestions: Array<Suggestion>; start: number; me: Me }) {
  const { width } = useWindowDimensions();
  // Only where it opens. Later changes would pull the page away from under their finger.
  const [offset] = useState({ x: start * width, y: 0 });
  const position = useSharedValue(start);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => {
    position.set(contentOffset.x / width);
  });
  return (
    <View>
      {/* As wide as the screen, and with room above and below, so that the shadows are not cut off. */}
      <Animated.ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={offset}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={{ marginHorizontal: -PAGE_PADDING, marginTop: -SHADOW - 8, marginBottom: -SHADOW + 8 }}
      >
        {suggestions.map((suggestion, index) => (
          <View
            key={index}
            className="justify-center"
            style={{ width, paddingHorizontal: PAGE_PADDING, paddingVertical: SHADOW }}
          >
            <SuggestionRow suggestion={suggestion} me={me} />
          </View>
        ))}
      </Animated.ScrollView>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="-mb-2.5 mt-2.5 flex-row justify-center gap-1.5"
      >
        {suggestions.map((_, slot) => (
          <Dot key={slot} position={position} slot={slot} />
        ))}
      </View>
    </View>
  );
}

/** What to read next and, once there is one, the weekly card. A new card comes first. */
function NextUp({ me }: { me: Me }) {
  const { suggestion: week, isWaiting } = useWeekSuggestion();
  const book = useSuggestion();
  const stop = useStop("next");
  if (!book || isWaiting) {
    return <View style={{ height: ART.height }} />;
  }
  return (
    <Rise order={3}>
      <View ref={stop}>
        {week ? (
          <Pager suggestions={[book, week]} start={week.isNew ? 1 : 0} me={me} />
        ) : (
          <SuggestionRow suggestion={book} me={me} />
        )}
      </View>
    </Rise>
  );
}

/** Opens the water, where a glass is added. When that is too soon, it shows the wait and the card takes the tap. */
function GlassButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const wait = useGlassWait();
  if (!wait) {
    return <RoundButton icon="plus" label={t("home.addGlass")} onPress={onPress} />;
  }
  return (
    <View
      accessible
      accessibilityLabel={t("home.nextGlass", { time: wait.clock })}
      pointerEvents="none"
      className="flex-row items-center gap-1 self-start rounded-full border border-line bg-card px-3 py-1.5"
    >
      <Icon name="hourglass" size={14} />
      <Text className={`text-ink ${TYPE.label}`} style={TABULAR}>
        {wait.minutes}
      </Text>
    </View>
  );
}

/** What they drank today and how much of the goal is left. The water in it rises with each glass. */
function WaterCard({ glasses }: { glasses: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  const target = useTargetGlasses();
  const glassesText = useGlassesText();
  const [size, setSize] = useState({ width: 160, height: 150 });
  const tank = useRef<ComponentRef<typeof View>>(null);
  const dark = useUniwind().theme === "dark";
  const world = useWater({ glasses, filled: glasses / target }, cardPlace(size, dark));
  const left = Math.max(0, target - glasses);
  /** The screen grows out of the water in this card. */
  const open = () =>
    tank.current?.measureInWindow((x, y, width, height) =>
      router.navigate({ pathname: "/water", params: { x, y, width, height } }),
    );
  return (
    <Pressable
      ref={useStop("water")}
      accessible={false}
      onPress={open}
      className={`flex-1 gap-2 overflow-hidden p-3 active:opacity-70 ${CARD}`}
    >
      <View
        ref={tank}
        pointerEvents="none"
        className="absolute inset-0"
        onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
      >
        <WaterTank world={world} {...size} />
      </View>
      <View className="h-14 flex-row items-center justify-end">
        <GlassButton onPress={open} />
      </View>
      {/* The whole card opens the water, and this part says so to a screen reader. */}
      <Pressable accessibilityRole="button" onPress={open}>
        <Text numberOfLines={2} className={`text-ink ${TYPE.title}`} style={TABULAR}>
          {t("home.glasses", { glasses, count: target })}
        </Text>
        <Text numberOfLines={2} className={`text-scene-soft ${TYPE.note}`} style={TABULAR}>
          {left > 0 ? t("home.glassesLeft", { left, amount: glassesText(left) }) : t("home.goalReached")}
        </Text>
      </Pressable>
      <View className="h-1.5 overflow-hidden rounded-full bg-breath">
        <Fill value={glasses / target} color="bg-ink" />
      </View>
    </Pressable>
  );
}

/** How many to-dos are left today, and the first of them. */
const describeTodos = ({ data, isError }: ReturnType<typeof useTodos>, t: TFunction) => {
  if (!data) {
    return { title: t("home.todos"), note: t(isError ? "home.todosFailed" : "home.todosLoading"), done: 0 };
  }
  const { today, todos } = data;
  const doneToday = todos.filter(({ doneOn }) => doneOn === today).length;
  const open = todos.filter(({ doneOn }) => !doneOn);
  const due = open.filter((todo) => todo.due <= today);
  const all = due.length + doneToday;
  const done = all > 0 ? doneToday / all : 0;
  const [first] = due;
  if (first) {
    return { title: t("home.todosLeft", { count: due.length }), note: first.title, done };
  }
  if (doneToday > 0) {
    return { title: t("home.allDone"), note: t("home.finished", { done: doneToday }), done };
  }
  return {
    title: t("home.nothingDue"),
    note: open.length > 0 ? t("home.comingUp", { open: open.length }) : t("home.addOne"),
    done,
  };
};

function TodosCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const todos = useTodos();
  const { title, note, done } = describeTodos(todos, t);
  const empty = todos.data?.todos.every(({ doneOn }) => doneOn) ?? false;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${note}`}
      onPress={() => router.navigate(empty ? "/todo/new" : "/tasks")}
      className={`flex-1 gap-2 p-3 active:opacity-70 ${CARD}`}
    >
      <View className="h-14 flex-row items-center justify-between">
        <View className={`h-9 w-9 items-center justify-center rounded-2xl ${COINS.mind.soft}`}>
          <Icon name="list-todo" color={COINS.mind.color} />
        </View>
        <Icon name={empty ? "plus" : "arrow-right"} color="ink-soft" />
      </View>
      <View>
        <Text numberOfLines={2} className={`text-ink ${TYPE.title}`} style={TABULAR}>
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

function Dashboard({ me, onTooSmall }: { me: Me; onTooSmall: () => void }) {
  return (
    <View className="flex-1 justify-between gap-3">
      <View className="shrink gap-1">
        <Header me={me} />
        <Clock me={me} onTooSmall={onTooSmall} />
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
  // Only on a very small screen or with very large text.
  const [scrolls, setScrolls] = useState(false);
  return (
    <TabPage scrolls={scrolls} scene={<Scene climbed={me ? focusMinutes(me) / FOCUS_TARGET : 0} />}>
      <MeGate>{(loaded) => <Dashboard me={loaded} onTooSmall={() => setScrolls(true)} />}</MeGate>
    </TabPage>
  );
}
