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
import { TYPE } from "@/design";
import type { Me } from "@/me";
import { EASE, Rise } from "@/motion";
import { TODO_REWARD, WATER_REWARD } from "@/rewards";
import { SpeechBubble } from "@/speech-bubble";
import { HOME_TAB, TabBar } from "@/tab-bar";
import { DAY_MS, dayInIndia } from "@/time";
import type { Todos } from "@/todos";
import { StopsContext } from "@/tour-stops";
import type { Stop, Stops } from "@/tour-stops";
import { Button } from "@/ui";

/** Larger than any screen, so that the dimmed part around the hole covers all of it. */
const DIM = 1600;
const CAT_WIDTH = 124;
const CAT_HEIGHT = CAT_WIDTH * CAT_RATIO;
const BUBBLE_WIDTH = 270;
const EDGE = 16;
const MOVE = { duration: 520, easing: EASE };
const JUMP_MS = 270;

const daysAgo = (days: number) => dayInIndia(Date.now() - days * DAY_MS);

/** A good day in the life of the cat. */
const catsDay = (): Me => ({
  username: "dopify",
  balances: { mind: 6, health: 5, strength: 4, charisma: 2 },
  prices: { mind: 4, health: 3, strength: 2, charisma: 1 },
  priceMultiplier: 1,
  sharing: false,
  water: { glasses: 5, cap: 6 },
  streak: 12,
  activeDays: [0, 1, 2, 3, 4, 5].map(daysAgo),
  today: daysAgo(0),
  recent: [],
  agent: { working: false, laptop: null, since: null, secondsToday: 42 * 60 },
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

const POSES: Record<Stop, Pose> = {
  water: { holds: "glass", eyes: "happy" },
  next: { holds: "book" },
  plus: { holds: "dumbbell" },
  friends: { holds: "phone", eyes: "wink" },
};
const ROUTE: Array<Stop | undefined> = [undefined, "water", "next", "plus", "friends", undefined];

type Place = { x: number; y: number; width: number; height: number };

const measure = (view: ComponentRef<typeof View>) =>
  new Promise<Place>((resolve) => {
    view.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });

/** The cat jumps from one part of Home to the next and says what it is for. Home shows the numbers of the cat. */
export function HomeTour({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [client] = useState(() => createCatsData(t("tour.todo")));
  // Not inside the object: the React Compiler keeps the object, and would skip the hooks in it.
  const water = useRef<ComponentRef<typeof View>>(null);
  const nextUp = useRef<ComponentRef<typeof View>>(null);
  const plus = useRef<ComponentRef<typeof View>>(null);
  const friends = useRef<ComponentRef<typeof View>>(null);
  const stops: Stops = { water, next: nextUp, plus, friends };
  const root = useRef<ComponentRef<typeof View>>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [step, setStep] = useState(0);
  const [cat, setCat] = useState({ x: 0, y: 0 });
  const stop = ROUTE[step];
  const last = step === ROUTE.length - 1;

  const holeX = useSharedValue(0);
  const holeY = useSharedValue(0);
  const holeWidth = useSharedValue(0);
  const holeHeight = useSharedValue(0);
  const catX = useSharedValue(0);
  const catY = useSharedValue(0);

  const middle = ({ width, height }: typeof size) => ({
    x: (width - CAT_WIDTH) / 2,
    y: height * 0.62 - CAT_HEIGHT,
  });

  const jumpTo = (to: { x: number; y: number }) => {
    const peak = Math.min(cat.y, to.y) - 60;
    catX.set(withTiming(to.x, { duration: JUMP_MS * 2, easing: Easing.linear }));
    catY.set(
      withSequence(
        withTiming(peak, { duration: JUMP_MS, easing: Easing.out(Easing.quad) }),
        withTiming(to.y, { duration: JUMP_MS, easing: Easing.in(Easing.quad) }),
      ),
    );
    setCat(to);
  };

  const next = async () => {
    if (last) {
      onDone();
      return;
    }
    const target = ROUTE[step + 1];
    const view = target && stops[target].current;
    if (view && root.current) {
      const [origin, found] = await Promise.all([measure(root.current), measure(view)]);
      const place = { ...found, x: found.x - origin.x, y: found.y - origin.y };
      holeX.set(withTiming(place.x, MOVE));
      holeY.set(withTiming(place.y, MOVE));
      holeWidth.set(withTiming(place.width, MOVE));
      holeHeight.set(withTiming(place.height, MOVE));
      const x = place.x + (place.width - CAT_WIDTH) / 2;
      // It sits on the upper edge.
      jumpTo({ x: Math.min(size.width - CAT_WIDTH - 8, Math.max(8, x)), y: place.y - CAT_HEIGHT + 2 });
    } else {
      const to = middle(size);
      holeX.set(withTiming(size.width / 2, MOVE));
      holeY.set(withTiming(to.y, MOVE));
      holeWidth.set(withTiming(0, MOVE));
      holeHeight.set(withTiming(0, MOVE));
      jumpTo(to);
    }
    setStep(step + 1);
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

  const words = {
    water: t("tour.water", { points: WATER_REWARD, coin: t("coins.health") }),
    next: t("tour.next"),
    plus: t("tour.plus"),
    friends: t("tour.friends"),
  };
  const text = stop ? words[stop] : t(last ? "tour.done" : "tour.home");
  // Above the head, which is a little left of the middle of the cat because of the raised paw.
  const head = cat.x + CAT_WIDTH * 0.42;
  const bubbleX = Math.min(size.width - BUBBLE_WIDTH - EDGE, Math.max(EDGE, head - BUBBLE_WIDTH / 2));
  const above = size.height - cat.y + (stop === "water" || stop === "friends" ? 22 : 12);

  return (
    <View
      ref={root}
      className="flex-1 overflow-hidden bg-canvas"
      onLayout={({ nativeEvent: { layout } }) => {
        if (size.height === 0) {
          const start = middle(layout);
          setSize({ width: layout.width, height: layout.height });
          setCat(start);
          catX.set(start.x);
          catY.set(start.y);
          holeX.set(layout.width / 2);
          holeY.set(start.y);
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
      {size.height > 0 ? (
        <>
          <Animated.View pointerEvents="none" style={[{ position: "absolute" }, catStyle]}>
            <Cat
              width={CAT_WIDTH}
              hops={step}
              {...(stop ? POSES[stop] : { arm: "wave", ...(last && { eyes: "happy" }) })}
            />
          </Animated.View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(last ? "setup.openDashboard" : "common.continue")}
            onPress={() => void next()}
            className="absolute inset-0"
          />
          <View
            pointerEvents="none"
            style={{ position: "absolute", left: bubbleX, bottom: above, width: BUBBLE_WIDTH }}
          >
            <Rise key={step} order={4}>
              <SpeechBubble look="ink" tail={head - bubbleX}>
                {text}
              </SpeechBubble>
            </Rise>
          </View>
          <View pointerEvents="box-none" className="absolute inset-x-5 bottom-0 top-0 justify-end pb-32">
            {last ? (
              <Button title={t("setup.openDashboard")} trailingIcon="arrow-right" onPress={onDone} />
            ) : stop ? null : (
              <Text className={`-mb-11 text-center text-white ${TYPE.labelLarge}`}>{t("tour.hint")}</Text>
            )}
          </View>
        </>
      ) : null}
    </View>
  );
}
