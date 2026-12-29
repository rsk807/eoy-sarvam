import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import HomeScreen from "@/app/(tabs)/index";
import { CAT_RATIO, Cat } from "@/cat";
import type { Pose } from "@/cat";
import { useColor } from "@/colors";
import type { Me } from "@/me";
import { EASE, Rise } from "@/motion";
import { TODO_REWARD } from "@/rewards";
import { SpeechBubble } from "@/speech-bubble";
import { HOME_TAB, TabBar } from "@/tab-bar";
import { DAY_MS, dayInIndia } from "@/time";
import type { Todos } from "@/todos";
import { StopsContext } from "@/tour-stops";
import type { Stop, Stops } from "@/tour-stops";

/** Larger than any screen, so that the dimmed part around the hole covers all of it. */
const DIM = 1600;
const CAT_WIDTH = 104;
const CAT_HEIGHT = CAT_WIDTH * CAT_RATIO;
const BUBBLE_WIDTH = 252;
const EDGE = 16;
/** Light around what the cat points at. */
const HALO = 4;
const MOVE = { duration: 520, easing: EASE };
const JUMP_MS = 270;

const daysAgo = (days: number) => dayInIndia(Date.now() - days * DAY_MS);

/** A good day in the life of the cat. */
const catsDay = (): Me => ({
  username: "dopify",
  balances: { mind: 6, health: 5, strength: 4, charisma: 2 },
  prices: { mind: 2, health: 2, strength: 1, charisma: 1 },
  priceMultiplier: 1,
  rewardMultiplier: 2,
  sharing: false,
  water: { glasses: 5, cap: 6 },
  streak: 12,
  activeDays: [0, 1, 2, 3, 4, 5].map(daysAgo),
  today: daysAgo(0),
  recent: [],
  agent: { working: true, laptop: null, since: null, secondsToday: 42 * 60 },
  recap: null,
  emergencyPass: true,
  laptops: [{ id: "cat", name: "MacBook" }],
});

const catsTodos = (title: string): Todos => ({
  today: daysAgo(0),
  lastDue: daysAgo(-30),
  rewards: { onTime: TODO_REWARD, late: 1 },
  paid: { used: 1, limit: 4 },
  todos: [
    { title, id: "plants", doneOn: null },
    { title, id: "done", doneOn: daysAgo(0) },
  ].map((todo) => ({ ...todo, proof: "", currency: "health", due: daysAgo(0), reward: TODO_REWARD })),
});

const createCatsData = (todo: string) => {
  // It never asks the server, so what is in it stays, and nothing of it is saved.
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false, gcTime: Infinity } } });
  client.setQueryData<Me>(["me"], catsDay());
  client.setQueryData<Todos>(["todos"], catsTodos(todo));
  return client;
};

/** What to know on the first day, in this order: earn, spend, earn double, and friends. */
const FIRST: Stop = "plus";
const ROUTE: Array<Stop> = [FIRST, "chai", "agent", "friends"];
const POSES: Record<Stop, Pose> = {
  plus: { holds: "dumbbell" },
  chai: { arm: "wave", eyes: "happy" },
  agent: { arm: "up", eyes: "wink" },
  friends: { holds: "phone", eyes: "wink" },
};

/** Where the cat sits: on the upper edge of a part or, under a part at the top of the screen, on its own words. */
type Spot = { x: number; y: number; under: boolean };
type Place = { x: number; y: number; width: number; height: number };

const measure = (view: ComponentRef<typeof View>) =>
  new Promise<Place>((resolve) => {
    view.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });

function BubbleButton({ title, quiet, onPress }: { title: string; quiet?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={{ top: 10, bottom: 14 }}
      onPress={onPress}
      className="h-7 min-w-12 items-center justify-center px-2 active:opacity-60"
    >
      <Text
        maxFontSizeMultiplier={1.2}
        className={`font-label text-[13px] leading-[18px] ${quiet ? "text-on-ink/60" : "text-on-ink"}`}
      >
        {title}
      </Text>
    </Pressable>
  );
}

function Dots({ step }: { step: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="flex-1 flex-row items-center gap-1"
    >
      {ROUTE.map((stop, index) => (
        <View
          key={stop}
          className={`h-1.5 rounded-full ${index === step ? "w-4 bg-on-ink" : "w-1.5 bg-on-ink/30"}`}
        />
      ))}
    </View>
  );
}

/** The cat jumps to the few parts of Home that matter most. Home shows the numbers of the cat. */
export function HomeTour({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [client] = useState(() => createCatsData(t("tour.todo")));
  // Not inside the object: the React Compiler keeps the object, and would skip the hooks in it.
  const plus = useRef<ComponentRef<typeof View>>(null);
  const chai = useRef<ComponentRef<typeof View>>(null);
  const agent = useRef<ComponentRef<typeof View>>(null);
  const friends = useRef<ComponentRef<typeof View>>(null);
  const stops: Stops = { plus, chai, agent, friends };
  const root = useRef<ComponentRef<typeof View>>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [stop, setStop] = useState(FIRST);
  const [cat, setCat] = useState<Spot>();
  const step = ROUTE.indexOf(stop);
  const last = step === ROUTE.length - 1;

  const holeX = useSharedValue(0);
  const holeY = useSharedValue(0);
  const holeWidth = useSharedValue(0);
  const holeHeight = useSharedValue(0);
  const catX = useSharedValue(0);
  const catY = useSharedValue(0);

  const jumpTo = (from: number, to: Spot) => {
    const peak = Math.min(from, to.y) - 60;
    catX.set(withTiming(to.x, { duration: JUMP_MS * 2, easing: Easing.linear }));
    catY.set(
      withSequence(
        withTiming(peak, { duration: JUMP_MS, easing: Easing.out(Easing.quad) }),
        withTiming(to.y, { duration: JUMP_MS, easing: Easing.in(Easing.quad) }),
      ),
    );
    setCat(to);
  };

  const goTo = async (target: Stop, from: number, screen: typeof size) => {
    const view = stops[target].current;
    if (!view || !root.current) {
      return;
    }
    const [origin, found] = await Promise.all([measure(root.current), measure(view)]);
    const place = {
      x: found.x - origin.x - HALO,
      y: found.y - origin.y - HALO,
      width: found.width + HALO * 2,
      height: found.height + HALO * 2,
    };
    holeX.set(withTiming(place.x, MOVE));
    holeY.set(withTiming(place.y, MOVE));
    holeWidth.set(withTiming(place.width, MOVE));
    holeHeight.set(withTiming(place.height, MOVE));
    const x = place.x + (place.width - CAT_WIDTH) / 2;
    const under = place.y < screen.height / 2;
    jumpTo(from, {
      under,
      x: Math.min(screen.width - CAT_WIDTH - 8, Math.max(8, x)),
      y: under ? place.y + place.height + 6 : place.y - CAT_HEIGHT + 2,
    });
  };

  const next = async () => {
    const target = ROUTE[step + 1];
    if (!target) {
      onDone();
      return;
    }
    await goTo(target, cat?.y ?? 0, size);
    setStop(target);
  };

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

  // Its head is a little left of its middle because of the raised paw.
  const head = (cat?.x ?? 0) + CAT_WIDTH * 0.42;
  const bubbleX = Math.min(size.width - BUBBLE_WIDTH - EDGE, Math.max(EDGE, head - BUBBLE_WIDTH / 2));

  return (
    <View
      ref={root}
      className="flex-1 overflow-hidden bg-canvas"
      onLayout={({ nativeEvent: { layout } }) => {
        if (size.height === 0) {
          const start = { x: (layout.width - CAT_WIDTH) / 2, y: layout.height / 2 };
          setSize({ width: layout.width, height: layout.height });
          catX.set(start.x);
          catY.set(start.y);
          holeX.set(layout.width / 2);
          holeY.set(layout.height);
          void goTo(FIRST, start.y, layout);
        }
      }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        className="flex-1"
      >
        <StopsContext value={stops}>
          <QueryClientProvider client={client}>
            <HomeScreen />
            <TabBar state={HOME_TAB} navigateToTab={() => undefined} />
          </QueryClientProvider>
        </StopsContext>
      </View>
      {/* A frame with a border so wide that only its hole is left open. */}
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", borderWidth: DIM, borderRadius: DIM + 18, borderColor: scrim }, dim]}
      />
      {/* A tap anywhere goes on. */}
      {cat ? (
        <Pressable accessible={false} onPress={() => void next()} className="absolute inset-0">
          <Animated.View pointerEvents="none" style={[{ position: "absolute" }, catStyle]}>
            <Cat width={CAT_WIDTH} hops={step} {...POSES[stop]} />
          </Animated.View>
          <View
            style={{
              position: "absolute",
              left: bubbleX,
              width: BUBBLE_WIDTH,
              ...(cat.under
                ? { top: cat.y + CAT_HEIGHT - 3 }
                : { bottom: size.height - cat.y + (stop === "friends" ? 20 : 12) }),
            }}
          >
            <Rise key={step} order={4}>
              <SpeechBubble
                look="ink"
                tail={cat.under ? "none" : head - bubbleX}
                footer={
                  <View className="mt-2 flex-row items-center">
                    <Dots step={step} />
                    {last ? null : <BubbleButton title={t("common.skip")} quiet onPress={onDone} />}
                    <BubbleButton title={t(last ? "common.done" : "tour.next")} onPress={() => void next()} />
                  </View>
                }
              >
                {t(`tour.${stop}`)}
              </SpeechBubble>
            </Rise>
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}
