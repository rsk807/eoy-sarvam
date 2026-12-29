import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, Pressable, Text, View } from "react-native";
import Animated, {
  Easing,
  LayoutAnimationConfig,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";

import FriendsTab from "@/app/(tabs)/friends";
import HomeScreen from "@/app/(tabs)/index";
import ProfileScreen from "@/app/(tabs)/profile";
import TasksScreen from "@/app/(tabs)/tasks";
import QuickAddScreen from "@/app/quick-add";
import { BREAKS, KINDS } from "@/break-price";
import { CAT_RATIO, Cat } from "@/cat";
import type { Pose } from "@/cat";
import { catsDay, createCatsData } from "@/cats-data";
import { useColor } from "@/colors";
import { TYPE } from "@/design";
import { LANGUAGES } from "@/languages";
import type { Me } from "@/me";
import { EASE, Fill } from "@/motion";
import {
  CALL_MINUTES,
  CALL_REWARD,
  FOCUS_TARGET,
  GYM_MINUTES,
  GYM_REWARD,
  MATHS_ROUNDS,
  READING_REWARD,
  TODOS_DAILY,
  TODO_LATE_REWARD,
  TODO_REWARD,
  WATER_CAP,
  WATER_REWARD,
  WATER_WAIT_MINUTES,
  WORKING_MULTIPLIER,
} from "@/rewards";
import { SpeechBubble } from "@/speech-bubble";
import { HOME_TAB, TabBar } from "@/tab-bar";
import {
  CHAPTERS,
  GAP,
  LAST_STEP,
  afterChapter,
  firstStepOf,
  placeCat,
  scrollFor,
  stepAt,
} from "@/tour-steps";
import type { ChapterId, Place, Stop } from "@/tour-steps";
import { TourContext, createTour } from "@/tour-stops";
import { Icon } from "@/ui";

/** Larger than any screen, so that the dimmed part around the hole covers all of it. */
const DIM = 1600;
const CAT = { width: 112, height: 112 * CAT_RATIO };
const BUBBLE_WIDTH = 330;
const EDGE = 16;
/** Light around what the cat points at. */
const HALO = 4;
/** The buttons are 44 high like those of the tab bar, and this makes them 48 to touch. */
const TOUCH_SLOP = { top: 4, bottom: 4 };
/** What the buttons take at the end of the screen, with the space around them. */
const CONTROLS = 84;
const MOVE = { duration: 520, easing: EASE };
const JUMP_MS = 270;
/** Between two looks at where something is. */
const LOOK_MS = 60;
const LOOKS = 20;

const POSES: Partial<Record<Stop, Pose>> = {
  home: { arm: "wave" },
  streak: { eyes: "happy" },
  water: { holds: "glass", eyes: "happy" },
  next: { holds: "book" },
  chai: { eyes: "happy" },
  plus: { holds: "dumbbell" },
  addTodo: { holds: "phone" },
  addWater: { holds: "glass" },
  addBook: { holds: "book" },
  addGym: { holds: "dumbbell" },
  addCall: { holds: "phone", eyes: "happy" },
  proof: { holds: "phone" },
  friends: { holds: "phone", eyes: "wink" },
  ranks: { eyes: "wink" },
  apps: { arm: "stop" },
  body: { holds: "dumbbell" },
  bedtime: { eyes: "asleep" },
  reminders: { holds: "phone" },
  done: { arm: "wave", eyes: "happy" },
};

const TAB_OF: Record<ChapterId, number> = { home: 0, earn: 0, tasks: 1, friends: 2, profile: 3 };

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const measure = (view: Pick<ComponentRef<typeof View>, "measureInWindow">) =>
  new Promise<Place>((resolve) => {
    view.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });

/** Waits until it has a size and has stopped moving. Undefined when it never gets one. */
const findStill = async (
  view: ComponentRef<typeof View>,
  isThere: (place: Place) => boolean,
  looks = LOOKS,
  before?: Place,
): Promise<Place | undefined> => {
  const place = await measure(view);
  const still = before !== undefined && before.y === place.y && before.height === place.height;
  if (looks === 0 || (still && place.width > 0 && isThere(place))) {
    return place.width > 0 ? place : undefined;
  }
  await sleep(LOOK_MS);
  return findStill(view, isThere, looks - 1, place);
};

/** What the cat says at each stop. */
const useWords = (stop: Stop) => {
  const { t } = useTranslation();
  const [short, long] = BREAKS;
  switch (stop) {
    case "agent":
      return t("tour.agent", { times: WORKING_MULTIPLIER });
    case "clock":
      return t("tour.clock", { target: FOCUS_TARGET });
    case "water":
      return t("tour.water", { points: WATER_REWARD, coin: t("coins.health") });
    case "chai":
      return t("tour.chai", { short, two: KINDS[short], long, three: KINDS[long] });
    case "addTodo":
      return t("tour.addTodo", { points: TODO_REWARD, late: TODO_LATE_REWARD });
    case "addWater":
      return t("tour.addWater", { minutes: WATER_WAIT_MINUTES, cap: WATER_CAP });
    case "addBook":
      return t("tour.addBook", {
        languages: Object.keys(LANGUAGES).length,
        points: READING_REWARD,
        coin: t("coins.mind"),
      });
    case "addMaths":
      return t("tour.addMaths", { rounds: MATHS_ROUNDS });
    case "addGym":
      return t("tour.addGym", { minutes: GYM_MINUTES, points: GYM_REWARD, coin: t("coins.strength") });
    case "addCall":
      return t("tour.addCall", { minutes: CALL_MINUTES, points: CALL_REWARD, coin: t("coins.charisma") });
    case "board":
      return t("tour.board", { limit: TODOS_DAILY });
    default:
      return t(`tour.${stop}`);
  }
};

/** The real screen of a chapter, filled with the data of the cat. */
function Screen({ chapter, stop }: { chapter: ChapterId; stop: Stop }) {
  const page = stop === "ranks" ? 1 : 0;
  const tab = TAB_OF[chapter];
  return (
    <>
      {/* Everything is in place at once. What still arrives while the tour lays out could stay invisible. */}
      <LayoutAnimationConfig key={`${tab} ${page}`} skipEntering>
        {chapter === "home" || chapter === "earn" ? <HomeScreen /> : null}
        {chapter === "tasks" ? <TasksScreen /> : null}
        {chapter === "friends" ? <FriendsTab openPage={page} /> : null}
        {chapter === "profile" ? <ProfileScreen /> : null}
      </LayoutAnimationConfig>
      <TabBar state={{ ...HOME_TAB, index: tab }} navigateToTab={() => undefined} />
      {chapter === "earn" && stop !== "plus" ? (
        <LayoutAnimationConfig skipEntering>
          <View className="absolute inset-0">
            <QuickAddScreen />
          </View>
        </LayoutAnimationConfig>
      ) : null}
    </>
  );
}

/** The screen with the cat on it. A tap anywhere goes on. */
function Stage({ step, onNext }: { step: number; onNext: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { top } = insets;
  const covered = insets.bottom + CONTROLS;
  const { chapter, stop } = stepAt(step);
  const [tour] = useState(createTour);
  const [client] = useState(() => createCatsData(t("tour.todo"), t("tour.todoProof")));
  const root = useRef<ComponentRef<typeof View>>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [bubble, setBubble] = useState(0);
  const [cat, setCat] = useState({ step: -1, x: 0, y: 0 });
  const catWasAt = useRef(0);
  const words = useWords(stop);

  const holeX = useSharedValue(0);
  const holeY = useSharedValue(0);
  const holeWidth = useSharedValue(0);
  const holeHeight = useSharedValue(0);
  const catX = useSharedValue(0);
  const catY = useSharedValue(0);
  const spoken = useSharedValue(0);

  // The one place where the cat has a working agent, to show what that looks like.
  const working = stop === "agent";
  useEffect(() => {
    client.setQueryData<Me>(["me"], catsDay(working));
  }, [client, working]);

  useEffect(() => {
    if (size.height === 0 || bubble === 0) {
      return undefined;
    }
    // After a quick second tap, what the first one found is out of date.
    let current = true;
    spoken.set(0);
    const room = { width: size.width, height: size.height - covered, top };

    const find = async (): Promise<Place | undefined> => {
      const view = tour.stops.get(stop)?.current;
      if (!view || !root.current) {
        return undefined;
      }
      const origin = await measure(root.current);
      // A sheet starts below the screen. A row further down a page is there already.
      const isThere = ({ y }: Place) => chapter !== "earn" || y < origin.y + origin.height;
      const look = async () => {
        const place = await findStill(view, isThere);
        return place && { ...place, x: place.x - origin.x, y: place.y - origin.y };
      };
      const place = await look();
      const page = tour.page.current;
      const frame = page?.getNativeScrollRef();
      const content = page?.getInnerViewRef();
      const by = place && chapter !== "earn" ? scrollFor(place, room, CAT, bubble) : 0;
      if (!current || by === 0 || !page || !frame || !content) {
        return place;
      }
      const [outer, inner] = await Promise.all([measure(frame), measure(content)]);
      if (!current) {
        return undefined;
      }
      page.scrollTo({ y: Math.max(0, outer.y - inner.y + by), animated: false });
      await sleep(LOOK_MS);
      return look();
    };

    const goThere = async () => {
      const found = await find();
      if (!current) {
        return;
      }
      const to = placeCat(found, room, CAT, bubble);
      const hole = found
        ? {
            x: found.x - HALO,
            y: found.y - HALO,
            width: found.width + HALO * 2,
            height: found.height + HALO * 2,
          }
        : { x: size.width / 2, y: to.y, width: 0, height: 0 };
      holeX.set(withTiming(hole.x, MOVE));
      holeY.set(withTiming(hole.y, MOVE));
      holeWidth.set(withTiming(hole.width, MOVE));
      holeHeight.set(withTiming(hole.height, MOVE));
      const peak = Math.min(catWasAt.current, to.y) - 60;
      catWasAt.current = to.y;
      catX.set(withTiming(to.x, { duration: JUMP_MS * 2, easing: Easing.linear }));
      catY.set(
        withSequence(
          withTiming(peak, { duration: JUMP_MS, easing: Easing.out(Easing.quad) }),
          withTiming(to.y, { duration: JUMP_MS, easing: Easing.in(Easing.quad) }),
        ),
      );
      spoken.set(withDelay(JUMP_MS, withTiming(1, { duration: 220 })));
      setCat({ step, ...to });
    };
    void goThere();
    return () => {
      current = false;
    };
  }, [
    step,
    chapter,
    stop,
    size,
    top,
    covered,
    bubble,
    tour,
    holeX,
    holeY,
    holeWidth,
    holeHeight,
    catX,
    catY,
    spoken,
  ]);

  const scrim = useColor("scrim");
  const dim = useAnimatedStyle(() => ({
    left: holeX.get() - DIM,
    top: holeY.get() - DIM,
    width: holeWidth.get() + DIM * 2,
    height: holeHeight.get() + DIM * 2,
  }));
  const catStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: catX.get() }, { translateY: catY.get() }],
  }));

  const speaking = useAnimatedStyle(() => ({ opacity: spoken.get() }));

  // Above the head, which is a little left of the middle of the cat because of the raised paw.
  const head = cat.x + CAT.width * 0.42;
  const bubbleWidth = Math.min(BUBBLE_WIDTH, size.width - EDGE * 2);
  const bubbleX = Math.min(size.width - bubbleWidth - EDGE, Math.max(EDGE, head - bubbleWidth / 2));

  return (
    <View
      ref={root}
      className="flex-1 overflow-hidden bg-canvas"
      onLayout={({ nativeEvent: { layout } }) => {
        if (size.height === 0) {
          const start = placeCat(undefined, { ...layout, height: layout.height - covered, top }, CAT, 0);
          catX.set(start.x);
          catY.set(start.y);
          catWasAt.current = start.y;
          holeX.set(layout.width / 2);
          holeY.set(start.y);
        }
        if (size.height !== layout.height || size.width !== layout.width) {
          setSize({ width: layout.width, height: layout.height });
        }
      }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        className="flex-1"
      >
        <TourContext value={tour}>
          <QueryClientProvider client={client}>
            {/* Lifts the tab bar and the end of each page above the buttons. */}
            <SafeAreaInsetsContext value={{ ...insets, bottom: covered }}>
              <Screen chapter={chapter} stop={stop} />
            </SafeAreaInsetsContext>
          </QueryClientProvider>
        </TourContext>
      </View>
      {/* A frame with a border so wide that only its hole is left open. */}
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", borderWidth: DIM, borderRadius: DIM + 18, borderColor: scrim }, dim]}
      />
      {size.height > 0 ? (
        <>
          <Animated.View pointerEvents="none" style={[{ position: "absolute" }, catStyle]}>
            <Cat width={CAT.width} hops={step} {...POSES[stop]} />
          </Animated.View>
          <View
            pointerEvents="none"
            onLayout={({ nativeEvent: { layout } }) => setBubble(layout.height)}
            style={{
              position: "absolute",
              left: bubbleX,
              top: cat.y - GAP - bubble,
              width: bubbleWidth,
              // Its words belong to this step, and its place still to the last one.
              opacity: cat.step === step ? 1 : 0,
            }}
          >
            <Animated.View style={speaking}>
              <SpeechBubble look="ink" tail={head - bubbleX} whole>
                {words}
              </SpeechBubble>
            </Animated.View>
          </View>
          {/* Only a shortcut, because the round button does the same. */}
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            onPress={onNext}
            className="absolute inset-0"
          />
        </>
      ) : null}
    </View>
  );
}

function SkipLink({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={TOUCH_SLOP}
      onPress={onPress}
      className="h-11 min-w-12 shrink items-center justify-center px-2.5 active:opacity-60"
    >
      <Text
        numberOfLines={2}
        maxFontSizeMultiplier={1.15}
        className={`text-center text-ink-soft ${TYPE.label}`}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export const useChapterNames = (): Record<ChapterId, string> => {
  const { t } = useTranslation();
  return {
    home: t("tabs.index"),
    earn: t("tabs.quickActions"),
    tasks: t("tabs.tasks"),
    friends: `${t("friends.title")} · ${t("ranks.title")}`,
    profile: t("tabs.profile"),
  };
};

/** The cat walks through the whole app, one chapter for each part. The screens show the numbers of the cat. */
export function CatTour({
  from = "home",
  onBack,
  onDone,
}: {
  from?: ChapterId;
  /** For going back from where it started. */
  onBack: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const names = useChapterNames();
  const start = firstStepOf(from);
  const [step, setStep] = useState(start);
  const { chapter, place, of } = stepAt(step);
  const last = step === LAST_STEP;
  const open = CHAPTERS.findIndex(({ id }) => id === chapter);

  const next = () => (last ? onDone() : setStep(step + 1));
  const back = () => (step === start ? onBack() : setStep(step - 1));
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (step === start) {
        onBack();
      } else {
        setStep(step - 1);
      }
      return true;
    });
    return () => subscription.remove();
  }, [step, start, onBack]);

  return (
    <View className="flex-1 bg-canvas">
      <Stage step={step} onNext={next} />
      <View
        pointerEvents="box-none"
        className="absolute inset-x-4 bottom-0 gap-2.5"
        style={{ paddingBottom: bottom + 10 }}
      >
        <View
          accessible
          accessibilityLabel={`${names[chapter]}, ${t("common.stepOf", { step: place, total: of })}`}
          pointerEvents="none"
          className="flex-row gap-1.5"
        >
          {CHAPTERS.map(({ id }, index) => (
            <View key={id} className="h-1 flex-1 overflow-hidden rounded-full bg-ink/25">
              <Fill value={index < open ? 1 : index === open ? place / of : 0} color="bg-ink" />
            </View>
          ))}
        </View>
        <View
          className="flex-row items-center rounded-[21px] border border-line bg-bar p-1"
          style={{ boxShadow: "0 8px 24px rgba(17, 19, 24, 0.08)" }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
            hitSlop={TOUCH_SLOP}
            onPress={back}
            className="h-11 w-[52px] items-center justify-center rounded-[16px] bg-bar-on active:opacity-60"
          >
            <Icon name="chevron-left" size={22} />
          </Pressable>
          {last ? null : (
            <View className="flex-1 flex-row items-center justify-center">
              <SkipLink title={t("tour.skipChapter")} onPress={() => setStep(afterChapter(step))} />
              <SkipLink title={t("tour.skipAll")} onPress={onDone} />
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(last ? "setup.openDashboard" : "tour.forward")}
            hitSlop={TOUCH_SLOP}
            onPress={next}
            className={`h-11 items-center justify-center rounded-[16px] bg-ink active:opacity-80 ${last ? "ml-1 flex-1 px-3" : "w-[52px]"}`}
          >
            {last ? (
              <Text numberOfLines={1} maxFontSizeMultiplier={1.3} className={`text-on-ink ${TYPE.label}`}>
                {t("setup.openDashboard")}
              </Text>
            ) : (
              <Icon name="chevron-right" size={22} color="on-ink" />
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}
