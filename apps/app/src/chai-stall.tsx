import { ImpactFeedbackStyle, impactAsync } from "expo-haptics";
import { useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import type { EasingFunction, EasingFunctionFactory, SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useBlockedApp } from "@/blocked-app";
import { BREAKS, KINDS, canPayWith, longestBreak, mixText, pickCoins } from "@/break-price";
import type { BreakMinutes } from "@/break-price";
import { CAT_RATIO, Cat } from "@/cat";
import type { Pose } from "@/cat";
import {
  Awning,
  BASE,
  Bell,
  ChaiGlass,
  Counter,
  FILL,
  FULL,
  GlassShadow,
  PAN,
  Pan,
  Posts,
  STOVE,
  STREAM,
  Sky,
  Steam,
  Stove,
} from "@/chai-art";
import { useColor } from "@/colors";
import { RoundButton, TYPE } from "@/design";
import { CURRENCIES, messageOf, useBuyTime, useMe } from "@/me";
import type { Currency, Me } from "@/me";
import { QueryGate } from "@/me-gate";
import { EASE, MotionView, Rise, rise } from "@/motion";
import { TABULAR } from "@/player";
import { chaiMade } from "@/settings";
import { dayInIndia } from "@/time";
import { Button, COINS, ErrorText, Icon, SafeArea } from "@/ui";

/** Where to get more of a coin. */
const EARN: Record<Currency, Href> = {
  mind: "/read",
  health: "/water",
  strength: "/gym",
  charisma: "/call",
};
const GLASSES = {
  5: { name: "blocking.cutting", width: 40, height: 48 },
  10: { name: "blocking.fullGlass", width: 58, height: 70 },
} as const;

const EDGE = 16;
const GAP = 12;
const PURSE_HEIGHT = 104;
const COIN = 46;
/** The top of the purse to the middle of its coins. */
const COIN_MIDDLE = 12 + COIN / 2;
const MENU_HEIGHT = 136;
const GLASS_SPACE = 72;
/** The wooden edge of the counter. */
const COUNTER_EDGE = 14;

// How the chai is made, in milliseconds.
const COIN_EVERY = 700;
const COIN_FLIES = 560;
const SPLASH = 460;
const LIFT = 540;
const TILT = 280;
const POUR = 1150;
const GROW = 760;
const POURED = LIFT + TILT + 160 + POUR;

/** The large glass of the break itself. It stands in the same place on both screens, so one can turn into the other. */
export const useBreakGlass = () => {
  const { width, height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const tall = Math.min(252, height * 0.31);
  const wide = tall * 0.78;
  return { width: wide, height: tall, left: (width - wide) / 2, top: top + 150 };
};

type Point = { x: number; y: number };

/** Where everything stands. The counter is as high as what lies on it, and the cat gets the rest. */
const usePlaces = () => {
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const purse = height - Math.max(bottom, 8) - 10 - PURSE_HEIGHT;
  const menu = purse - 10 - MENU_HEIGHT;
  const counter = menu - 8 - COUNTER_EDGE;
  const awning = top + 118;
  const cat = Math.min(width * 0.7, (counter - awning - 44) / CAT_RATIO);
  const column = (width - 2 * EDGE - GAP) / 2;
  const glass = (minutes: BreakMinutes): Point => ({
    x: EDGE + column / 2 + (minutes === BREAKS[0] ? 0 : column + GAP),
    y: menu + GLASS_SPACE,
  });
  const slot = (width - 2 * EDGE) / CURRENCIES.length;
  const coin = (currency: Currency): Point => ({
    x: EDGE + slot * (CURRENCIES.indexOf(currency) + 0.5),
    y: purse + COIN_MIDDLE,
  });
  // The handle of the pan ends just before the edge of the screen, and the stove is right below the pot.
  const stoveCenterX = width - 6 - PAN.width + PAN.center;
  const stove = { x: stoveCenterX - STOVE.width / 2, y: counter - STOVE.height };
  const pan = { x: stoveCenterX - PAN.center, y: stove.y - PAN.foot };
  return { width, top, purse, menu, counter, awning, cat, glass, coin, stoveCenterX, stove, pan };
};

function Coin({ currency, size = COIN }: { currency: Currency; size?: number }) {
  const { icon, color, soft } = COINS[currency];
  const borderColor = useColor(color);
  return (
    <View
      className={`items-center justify-center rounded-full ${soft}`}
      style={{ width: size, height: size, borderWidth: size * 0.07, borderColor }}
    >
      <Icon name={icon} size={size * 0.48} />
    </View>
  );
}

/** A coin on its way into the pan. */
function FlyingCoin({ currency, from, to, delay, pace }: FlyingCoinProps) {
  const part = useSharedValue(0);
  useEffect(() => {
    part.set(
      withDelay(delay, withTiming(1, { duration: COIN_FLIES * pace, easing: Easing.inOut(Easing.quad) })),
    );
  }, [part, delay, pace]);
  const style = useAnimatedStyle(() => {
    const done = part.get();
    return {
      opacity: done === 0 || done === 1 ? 0 : 1,
      transform: [
        { translateX: from.x + (to.x - from.x) * done - COIN / 2 },
        { translateY: from.y + (to.y - from.y) * done - 480 * done * (1 - done) - COIN / 2 },
        { rotateY: `${done * 720}deg` },
        { scale: 1 - done * 0.4 },
      ],
    };
  });
  return (
    <MotionView pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0 }, style]}>
      <Coin currency={currency} />
    </MotionView>
  );
}
type FlyingCoinProps = { currency: Currency; from: Point; to: Point; delay: number; pace: number };

const DROPS = Array.from({ length: 8 }, (_, index) => index);

function Drop({ index, out }: { index: number; out: SharedValue<number> }) {
  const angle = Math.PI * (1.1 + (index / (DROPS.length - 1)) * 0.8);
  const reach = 30 + (index % 3) * 12;
  const style = useAnimatedStyle(() => {
    const done = out.get();
    return {
      opacity: done === 0 ? 0 : 1 - done,
      transform: [
        { translateX: Math.cos(angle) * reach * done },
        { translateY: Math.sin(angle) * reach * done + 26 * done * done },
      ],
    };
  });
  return (
    <MotionView
      style={[
        { position: "absolute", width: 7, height: 7, borderRadius: 4, backgroundColor: STREAM.color },
        style,
      ]}
    />
  );
}

/** What jumps out of the pan when a coin falls in. */
function Splash({ at, delay, pace }: { at: Point; delay: number; pace: number }) {
  const out = useSharedValue(0);
  useEffect(() => {
    out.set(withDelay(delay, withTiming(1, { duration: SPLASH * pace, easing: Easing.out(Easing.quad) })));
  }, [out, delay, pace]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: at.x, top: at.y }}>
      {DROPS.map((index) => (
        <Drop key={index} index={index} out={out} />
      ))}
    </View>
  );
}

/** Not a word, so it is the same in every language. */
const SNORE = "z";

function Snore({ order, drift }: { order: number; drift: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const part = (drift.get() + order / 3) % 1;
    return {
      opacity: Math.sin(part * Math.PI),
      transform: [{ translateX: part * 26 }, { translateY: -part * 64 }, { scale: 0.6 + part * 0.6 }],
    };
  });
  return (
    <MotionView style={[{ position: "absolute" }, style]}>
      <Text allowFontScaling={false} className="font-headline text-[26px] leading-8 text-ink">
        {SNORE}
      </Text>
    </MotionView>
  );
}

function Snores() {
  const drift = useSharedValue(0);
  useEffect(() => {
    drift.set(withRepeat(withTiming(1, { duration: 3300, easing: Easing.linear }), -1));
  }, [drift]);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      {[0, 1, 2].map((order) => (
        <Snore key={order} order={order} drift={drift} />
      ))}
    </View>
  );
}

const beat = (to: number) => withTiming(to, { duration: 70 });

export type Order = { minutes: BreakMinutes; coins: Array<Currency> };

/** One of the two glasses, with what it costs below it. */
export function GlassChoice({
  me,
  order: { minutes, coins },
  level,
  busy,
  onPress,
}: {
  me: Me;
  order: Order;
  level: SharedValue<number>;
  busy: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { name, width, height } = GLASSES[minutes];
  const enough = coins.length === KINDS[minutes];
  const kinds = t("blocking.kinds", { amount: KINDS[minutes] });
  const mix = mixText(coins.map((coin) => ({ amount: me.prices[coin], name: t(`coins.${coin}`) })));
  const title = t(name, { minutes });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${enough ? mix : kinds}`}
      accessibilityState={{ disabled: !enough || busy, busy }}
      disabled={!enough || busy}
      onPress={onPress}
      className={`flex-1 items-center active:opacity-70 ${enough ? "" : "opacity-50"}`}
    >
      <View className="justify-end" style={{ height: GLASS_SPACE }}>
        <View className="absolute -inset-x-1" style={{ bottom: width * -0.1 }}>
          <GlassShadow width={width + 8} />
        </View>
        <ChaiGlass width={width} height={height} level={level} />
      </View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.2}
        className="mt-1.5 font-headline text-[18px] leading-6 text-ink"
      >
        {title}
      </Text>
      <View className="mt-1 h-6 flex-row items-center gap-2">
        {enough ? (
          coins.map((coin) => (
            <View key={coin} className="flex-row items-center gap-1">
              <Text allowFontScaling={false} className="font-code text-[14px] leading-5 text-ink">
                {me.prices[coin]}
              </Text>
              <Coin currency={coin} size={20} />
            </View>
          ))
        ) : (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.2}
            className={`text-ink ${TYPE.note}`}
          >
            {kinds}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

/** Their coins. A tap puts one into the mix, or opens the way to earn it when there are too few. */
export function Purse({
  me,
  used,
  spent,
  onPick,
  onEarn,
}: {
  me: Me;
  used: Array<Currency>;
  /** These have left it for the pan. */
  spent: Array<Currency>;
  onPick: (coin: Currency) => void;
  onEarn: (to: Href) => void;
}) {
  const { t } = useTranslation();
  return (
    <View className="flex-1 flex-row rounded-[26px] bg-card">
      {CURRENCIES.map((coin) => {
        const enough = canPayWith(me, coin);
        const balance = me.balances[coin];
        const cost = me.prices[coin];
        const name = t(`coins.${coin}`);
        const selected = used.includes(coin);
        return (
          <Pressable
            key={coin}
            accessibilityRole={enough ? "radio" : "button"}
            accessibilityState={{ checked: selected }}
            accessibilityLabel={
              enough
                ? t("blocking.pay", { cost, coin: name, balance })
                : t("blocking.earnCoin", { coin: name, missing: cost - balance })
            }
            disabled={spent.length > 0}
            onPress={() => (enough ? onPick(coin) : onEarn(EARN[coin]))}
            className={`flex-1 items-center px-1 pt-3 active:opacity-70 ${enough && !spent.includes(coin) ? "" : "opacity-40"}`}
          >
            <View>
              {selected ? (
                <View className="absolute -inset-[5px] rounded-full border-[2.5px] border-ink" />
              ) : null}
              <Coin currency={coin} />
            </View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.1}
              className="mt-2 font-strong text-[13px] leading-4 text-ink"
            >
              {name}
            </Text>
            <Text
              maxFontSizeMultiplier={1.1}
              className="font-code-soft text-[12px] leading-4 text-ink-soft"
              style={TABULAR}
            >
              {enough ? balance : `${balance}/${cost}`}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type Step = "asleep" | "awake" | "cooking" | "pouring";
const POSES: Record<Step, Pose> = {
  asleep: { eyes: "asleep", smile: false, arm: "down", tilt: 8 },
  awake: { arm: "up", tilt: -4 },
  cooking: { arm: "up", tilt: 4 },
  pouring: { eyes: "happy", arm: "up", tilt: 0 },
};

/** Before the bell rings. */
type Closed = {
  title: string;
  note: ReactNode;
  /** What stands on the counter, above the button for the bell and below it. */
  above: ReactNode;
  below: ReactNode;
};

/** The cat makes chai out of coins, and a glass of it is a break. */
export function ChaiStall({ closed, onLeave }: { closed?: Closed; onLeave: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { target } = useBlockedApp();
  const query = useMe();
  const buy = useBuyTime();
  const places = usePlaces();
  const breakGlass = useBreakGlass();
  const reducedMotion = useReducedMotion();
  const [step, setStep] = useState<Step>(closed ? "asleep" : "awake");
  const [picked, setPicked] = useState<Array<Currency>>([]);
  const [order, setOrder] = useState<Order>();
  const [hops, setHops] = useState(0);
  // Only the first chai of a day is made at full length.
  const [pace] = useState(() => (reducedMotion ? 0.2 : chaiMade.get() === dayInIndia(Date.now()) ? 0.55 : 1));
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  const swing = useSharedValue(0);
  const heat = useSharedValue(closed ? 0 : 1);
  const brew = useSharedValue(0);
  const lifted = useSharedValue(0);
  const tilted = useSharedValue(0);
  const away = useSharedValue(0);
  const falls = useSharedValue(0);
  const ends = useSharedValue(0);
  const level = useSharedValue(0);
  const aside = useSharedValue(0);
  const grown = useSharedValue(0);

  const wait = (ms: number) =>
    new Promise((resolve) => {
      setTimeout(resolve, ms * pace);
    });
  const move = (delay: number, duration: number, easing: EasingFunction | EasingFunctionFactory = EASE) =>
    withDelay(delay * pace, withTiming(1, { duration: duration * pace, easing }));

  const ring = async () => {
    void impactAsync(ImpactFeedbackStyle.Medium);
    swing.set(withSequence(beat(1), beat(-1), beat(1), beat(-1), beat(0.6), beat(0)));
    await wait(420);
    if (gone.current) {
      return;
    }
    setHops((count) => count + 1);
    setStep("awake");
    heat.set(withDelay(200, withTiming(1, { duration: 300 })));
  };

  const glassAt = places.glass(order?.minutes ?? BREAKS[0]);
  const pour = async () => {
    setStep("pouring");
    heat.set(withTiming(0, { duration: 200 }));
    aside.set(withTiming(1, { duration: LIFT * pace, easing: EASE }));
    lifted.set(move(0, LIFT));
    tilted.set(move(LIFT, TILT));
    falls.set(move(LIFT + TILT, 200, Easing.in(Easing.quad)));
    level.set(
      withDelay(
        (LIFT + TILT + 160) * pace,
        withTiming(FULL, { duration: POUR * pace, easing: Easing.linear }),
      ),
    );
    ends.set(move(POURED, 160, Easing.in(Easing.quad)));
    away.set(move(POURED + 60, 500));
    grown.set(move(POURED + 200, GROW));
    await wait(POURED + 200 + GROW + 60);
  };

  const pay = (me: Me, chosen: Order) => {
    const cooked = wait(COIN_EVERY * (chosen.coins.length - 1) + COIN_FLIES + SPLASH);
    const parts = chosen.coins.map((coin) => ({ amount: me.prices[coin], name: t(`coins.${coin}`) }));
    const serve = async () => {
      await cooked;
      if (gone.current) {
        return;
      }
      await pour();
      chaiMade.set(dayInIndia(Date.now()));
      if (!gone.current) {
        const receipt = t("blocking.spent", { coins: mixText(parts) });
        router.replace({ pathname: "/unlocked", params: { ...target, receipt } });
      }
    };
    setOrder(chosen);
    setStep("cooking");
    brew.set(move(COIN_FLIES, COIN_EVERY * (chosen.coins.length - 1) + SPLASH, Easing.linear));
    buy.mutate(
      {
        minutes: chosen.minutes,
        coins: chosen.coins,
        expectedCost: parts.reduce((sum, { amount }) => sum + amount, 0),
      },
      {
        onSuccess: () => void serve(),
        onError: () => {
          setOrder(undefined);
          setStep("awake");
          brew.set(withTiming(0, { duration: 200 }));
        },
      },
    );
  };

  const swinging = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.get() * 9}deg` }] }));
  // The cat makes room for the pan, which comes over the glass.
  const catMoves = order?.minutes === BREAKS[0] ? Math.max(0, glassAt.x + 16 - EDGE) : -8;
  const catStyle = useAnimatedStyle(() => ({ transform: [{ translateX: aside.get() * catMoves }] }));
  const spout = { x: glassAt.x + STREAM.width / 2, y: places.counter - 190 };
  const panStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: (spout.x - PAN.lip.x - places.pan.x) * lifted.get() + 260 * away.get() },
      { translateY: (spout.y - PAN.lip.y - places.pan.y) * lifted.get() - 40 * away.get() },
      { rotate: `${-52 * tilted.get()}deg` },
    ],
  }));
  const small = GLASSES[order?.minutes ?? BREAKS[0]];
  const streamHeight = glassAt.y - small.height * BASE - spout.y;
  const streamStyle = useAnimatedStyle(() => ({
    opacity: falls.get() > 0 && ends.get() < 1 ? 1 : 0,
    transform: [
      { translateY: (streamHeight / 2) * (falls.get() - 1 + ends.get()) },
      { scaleY: Math.max(0.001, falls.get() - ends.get()) },
    ],
  }));
  const growing = useAnimatedStyle(() => {
    const left = 1 - grown.get();
    return {
      opacity: grown.get() > 0 ? 1 : 0,
      transform: [
        { translateX: (glassAt.x - breakGlass.left - breakGlass.width / 2) * left },
        { translateY: (glassAt.y - breakGlass.top - breakGlass.height) * left },
        { scale: 1 - (1 - small.height / breakGlass.height) * left },
      ],
    };
  });
  const washing = useAnimatedStyle(() => ({ opacity: grown.get() }));

  const me = query.data;
  const short = step === "awake" && me !== undefined && longestBreak(me) === undefined;
  const spent = order?.coins ?? [];
  const panTop = { x: places.stoveCenterX, y: places.pan.y + 8 };

  const words = () => {
    if (step === "asleep" && closed) {
      return { title: closed.title, note: closed.note };
    }
    if (order) {
      const names = order.coins.map((coin) => t(`coins.${coin}`)).join(" + ");
      return { title: t(step === "pouring" ? "blocking.pouring" : "blocking.goesIn", { coins: names }) };
    }
    if (short) {
      return { title: t("blocking.notEnough"), note: t("blocking.notEnoughNote", { amount: KINDS[5] }) };
    }
    return {
      title: t("blocking.whichChai"),
      note: t("blocking.whichChaiNote", { few: KINDS[5], many: KINDS[10] }),
    };
  };
  const { title, note } = words();

  return (
    <View className="flex-1 overflow-hidden bg-canvas">
      <Sky />
      <Posts top={places.awning} floor={places.counter} />
      <MotionView
        style={[{ position: "absolute", left: EDGE, top: places.counter - places.cat * CAT_RATIO }, catStyle]}
      >
        <Cat width={places.cat} hops={hops} {...POSES[step]} />
      </MotionView>
      <Awning width={places.width} top={places.awning} />
      {step === "asleep" ? (
        <View
          style={{
            position: "absolute",
            left: EDGE + places.cat * 0.9,
            top: places.counter - places.cat * 0.9,
          }}
        >
          <Snores />
        </View>
      ) : null}

      <Counter top={places.counter} />
      <View pointerEvents="none" style={{ position: "absolute", left: places.stove.x, top: places.stove.y }}>
        <Stove heat={heat} />
      </View>
      {closed && step !== "pouring" && step !== "cooking" ? (
        <MotionView
          exiting={FadeOut.duration(200)}
          pointerEvents="none"
          style={[
            { position: "absolute", left: 24, top: places.counter - 32, transformOrigin: "bottom" },
            swinging,
          ]}
        >
          <Bell />
        </MotionView>
      ) : null}
      {step === "awake" || step === "cooking" ? (
        <MotionView
          entering={FadeIn.duration(400)}
          exiting={FadeOut.duration(200)}
          pointerEvents="none"
          style={{ position: "absolute", left: panTop.x - 12, top: panTop.y - 50 }}
        >
          <Steam />
        </MotionView>
      ) : null}

      <View className="absolute left-6 right-20" style={{ top: places.top + 12 }}>
        <Rise key={title}>
          <Text
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            numberOfLines={note ? 1 : 2}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.2}
            className={`text-ink ${TYPE.headlineLarge}`}
          >
            {title}
          </Text>
          {typeof note === "string" ? (
            <Text
              numberOfLines={2}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.2}
              className={`text-ink ${TYPE.body}`}
            >
              {note}
            </Text>
          ) : (
            note
          )}
        </Rise>
      </View>

      {step === "asleep" ? (
        <SafeArea edges={["bottom"]} className="absolute inset-x-0 bottom-0 gap-2 px-5 pb-6">
          {closed?.above}
          <Button title={t("blocking.ringBell")} icon="bell-ring" onPress={() => void ring()} />
          {closed?.below}
        </SafeArea>
      ) : (
        <View
          className="absolute"
          style={{
            left: EDGE,
            right: EDGE,
            top: places.menu,
            height: places.purse - places.menu + PURSE_HEIGHT,
          }}
        >
          <QueryGate query={query}>
            {(data) => {
              const used = pickCoins(data, BREAKS[0], picked);
              return (
                <>
                  <View className="flex-row" style={{ height: MENU_HEIGHT, gap: GAP }}>
                    {short ? (
                      <View className="flex-1 justify-center px-2">
                        <Button
                          title={t("blocking.earnFirst")}
                          onPress={() => router.navigate("/quick-add")}
                        />
                      </View>
                    ) : (
                      BREAKS.map((minutes, index) => {
                        const choice = { minutes, coins: pickCoins(data, minutes, used) };
                        return order && order.minutes !== minutes ? (
                          <View key={minutes} className="flex-1" />
                        ) : (
                          <MotionView
                            key={minutes}
                            entering={closed ? rise(index) : undefined}
                            exiting={FadeOut.duration(200)}
                            className="flex-1"
                          >
                            <GlassChoice
                              me={data}
                              order={order ?? choice}
                              level={level}
                              busy={order !== undefined}
                              onPress={() => pay(data, choice)}
                            />
                          </MotionView>
                        );
                      })
                    )}
                  </View>
                  <MotionView
                    entering={closed ? rise(2) : undefined}
                    style={{ height: PURSE_HEIGHT, marginTop: 10 }}
                  >
                    <Purse
                      me={data}
                      used={order ? order.coins : short ? [] : used}
                      spent={spent}
                      onEarn={(to) => router.navigate(to)}
                      onPick={(coin) => {
                        if (!used.includes(coin)) {
                          setPicked([...used.slice(1), coin]);
                          setHops((count) => count + 1);
                        }
                      }}
                    />
                  </MotionView>
                </>
              );
            }}
          </QueryGate>
        </View>
      )}

      <MotionView
        pointerEvents="none"
        style={[
          { position: "absolute", left: places.pan.x, top: places.pan.y },
          { transformOrigin: [PAN.lip.x, PAN.lip.y, 0] },
          panStyle,
        ]}
      >
        <Pan brew={brew} />
      </MotionView>
      <MotionView
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: glassAt.x - STREAM.width / 2,
            top: spout.y,
            width: STREAM.width,
            height: streamHeight,
            borderRadius: STREAM.width / 2,
            backgroundColor: STREAM.color,
          },
          streamStyle,
        ]}
      />
      {spent.map((coin, index) => (
        <View key={coin} pointerEvents="none" style={FILL}>
          <FlyingCoin
            currency={coin}
            from={places.coin(coin)}
            to={panTop}
            delay={index * COIN_EVERY * pace}
            pace={pace}
          />
          <Splash at={panTop} delay={(index * COIN_EVERY + COIN_FLIES) * pace} pace={pace} />
        </View>
      ))}

      {buy.isError && step === "awake" ? (
        <View className="absolute inset-x-6 rounded-2xl bg-card p-3" style={{ top: places.counter - 64 }}>
          <ErrorText>{messageOf(buy.error, t)}</ErrorText>
        </View>
      ) : null}

      {order ? (
        <>
          <MotionView pointerEvents="none" style={[FILL, washing]}>
            <Sky />
            <Counter top={breakGlass.top + breakGlass.height} />
          </MotionView>
          <MotionView
            pointerEvents="none"
            style={[
              { position: "absolute", left: breakGlass.left, top: breakGlass.top, transformOrigin: "bottom" },
              growing,
            ]}
          >
            <ChaiGlass width={breakGlass.width} height={breakGlass.height} level={level} />
          </MotionView>
        </>
      ) : (
        <View className="absolute right-4" style={{ top: places.top + 8 }}>
          {step === "asleep" ? null : <RoundButton icon="x" label={t("common.close")} onPress={onLeave} />}
        </View>
      )}
    </View>
  );
}
