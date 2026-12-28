import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { AppTile } from "@/app-logos";
import { mixText } from "@/break-price";
import { CAT_RATIO, Cat } from "@/cat";
import type { Pose } from "@/cat";
import { TYPE } from "@/design";
import { weekdayText } from "@/i18n/format";
import { MotionView, Pop, Rise, RollingNumber } from "@/motion";
import { BREAK_EXAMPLE, WATER_REWARD } from "@/rewards";
import { Scene } from "@/scene";
import { APPS, useLanguage } from "@/settings";
import { SlideButton } from "@/slide-button";
import { SpeechBubble } from "@/speech-bubble";
import { dayInIndia } from "@/time";
import { Button, SafeArea } from "@/ui";
import { WIDTH, screenPlace } from "@/water-float";
import { WaterScene, useWater } from "@/water-scene";

type App = (typeof APPS)[number];

/** How long one minute of the pretend break lasts. */
const MINUTE_MS = 620;
const PRETEND_TIME = "9:41";
const POSTS = ["bg-charisma-soft", "bg-health-soft", "bg-strength-soft", "bg-mind-soft"];
const POST_HEIGHT = 330;
const SLIDE_IN = SlideInDown.duration(480).easing(Easing.out(Easing.back(1.2)));

const useCatWidth = (part: number) => {
  const { width, height } = useWindowDimensions();
  return Math.min(width * part, (height * 0.42) / CAT_RATIO);
};

/** A home screen with the three apps on it, to tap one like always. */
function PretendPhone({ onOpen }: { onOpen: (app: App) => void }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const [today] = useState(() => dayInIndia(Date.now()));
  const width = useCatWidth(0.6);
  return (
    <View className="flex-1">
      <Scene />
      <SafeArea edges={["top"]} className="flex-1 justify-between pt-16">
        <View className="items-center">
          <Text maxFontSizeMultiplier={1} className="font-headline text-[64px] leading-[78px] text-ink">
            {PRETEND_TIME}
          </Text>
          <Text className={`text-ink ${TYPE.title}`}>
            {weekdayText(today, language)} {Number(today.slice(8))}
          </Text>
        </View>
        <View className="flex-row justify-evenly">
          {APPS.map((app) => (
            <Pressable
              key={app.id}
              accessibilityRole="button"
              onPress={() => onOpen(app)}
              className="items-center gap-2 active:opacity-70"
            >
              <AppTile id={app.id} size={66} />
              <Text className="font-label text-[13px] leading-[18px] text-ink">{app.name}</Text>
            </Pressable>
          ))}
        </View>
        <View className="items-center gap-4">
          <SpeechBubble>{t("practice.open")}</SpeechBubble>
          <View style={{ marginBottom: -width * 0.12 }}>
            <Cat width={width} eyes="wink" />
          </View>
        </View>
      </SafeArea>
    </View>
  );
}

/** The cat in front of an app, with one thing to do. */
function Stopped({
  title,
  note,
  pose,
  action,
  onPress,
}: {
  title: string;
  note: string;
  pose: Pose;
  action: string;
  onPress: () => void;
}) {
  const width = useCatWidth(0.88);
  return (
    <View className="flex-1 bg-canvas">
      <Scene />
      <SafeArea className="flex-1 justify-between px-6 pb-6 pt-16">
        <Rise className="gap-2">
          <Text accessibilityRole="header" className="font-headline text-[44px] leading-[56px] text-ink">
            {title}
          </Text>
          <Text className="font-body text-[17px] leading-[25px] text-ink">{note}</Text>
        </Rise>
        <View>
          <MotionView entering={SLIDE_IN} className="items-center">
            <Cat width={width} {...pose} />
          </MotionView>
          <View className="-mt-6">
            <Pop order={8}>
              <Button title={action} onPress={onPress} />
            </Pop>
          </View>
        </View>
      </SafeArea>
    </View>
  );
}

/** The real water with a glass that nobody has to drink. */
function PretendGlass({ onBuy }: { onBuy: () => void }) {
  const { t } = useTranslation();
  const screen = useWindowDimensions();
  const [added, setAdded] = useState(false);
  const world = useWater(
    { glasses: added ? 1 : 0, filled: added ? 0.3 : 0.1 },
    screenPlace((screen.height / screen.width) * WIDTH),
  );
  const health = t("coins.health");
  return (
    <View className="flex-1 bg-canvas">
      <WaterScene world={world} onReady={() => undefined} />
      <SafeArea pointerEvents="box-none" className="flex-1 justify-between px-5 pb-6 pt-16">
        <Rise key={String(added)} className="items-center gap-1 px-4">
          <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
            {added ? `+${WATER_REWARD} ${health}` : t("practice.drank")}
          </Text>
          <Text accessibilityLiveRegion="polite" className={`text-center text-ink ${TYPE.body}`}>
            {added
              ? t("practice.lend", { points: BREAK_EXAMPLE.health + BREAK_EXAMPLE.mind - WATER_REWARD })
              : t("practice.pretend")}
          </Text>
        </Rise>
        {added ? (
          <Pop order={6}>
            <Button
              title={t("practice.buy", {
                minutes: BREAK_EXAMPLE.minutes,
                coins: mixText([
                  { amount: BREAK_EXAMPLE.health, name: health },
                  { amount: BREAK_EXAMPLE.mind, name: t("coins.mind") },
                ]),
              })}
              onPress={onBuy}
            />
          </Pop>
        ) : (
          <SlideButton
            title={t("home.slideGlass")}
            label={t("home.addGlass")}
            icon="glass-water"
            wait={undefined}
            onSlide={() => {
              world.drop();
              setAdded(true);
            }}
          />
        )}
      </SafeArea>
    </View>
  );
}

/** Five minutes that pass in a few seconds, with a feed that has nothing in it. */
function PretendBreak({ app, onOver }: { app: App; onOver: () => void }) {
  const [minutes, setMinutes] = useState<number>(BREAK_EXAMPLE.minutes);
  const scrolled = useSharedValue(0);
  const width = useCatWidth(0.6);
  useEffect(() => {
    const duration = MINUTE_MS * (BREAK_EXAMPLE.minutes + 1);
    scrolled.set(withTiming(-POST_HEIGHT * 2.4, { duration, easing: Easing.inOut(Easing.quad) }));
  }, [scrolled]);
  useEffect(() => {
    const timer = setTimeout(() => (minutes > 0 ? setMinutes(minutes - 1) : onOver()), MINUTE_MS);
    return () => clearTimeout(timer);
  }, [minutes, onOver]);
  const feed = useAnimatedStyle(() => ({ transform: [{ translateY: scrolled.get() }] }));
  return (
    <View className="flex-1 overflow-hidden bg-canvas">
      <SafeArea edges={["top"]} className="z-10 bg-canvas">
        <View className="flex-row items-center justify-between px-5 pb-3 pt-4">
          <Text accessibilityRole="header" className={`flex-1 text-ink ${TYPE.headline}`}>
            {app.name}
          </Text>
          {/* The margin leaves room for the button to skip. */}
          <View className="mr-20 rounded-full bg-sand px-4 py-2">
            <RollingNumber value={minutes} size={20} suffix=":00" className="font-headline text-ink" />
          </View>
        </View>
      </SafeArea>
      <Animated.View style={feed} importantForAccessibility="no-hide-descendants">
        {POSTS.map((color) => (
          <View key={color} style={{ height: POST_HEIGHT }}>
            <View className="flex-row items-center gap-3 px-5 py-3">
              <View className="h-9 w-9 rounded-full bg-line-deep" />
              <View className="h-2.5 w-32 rounded-full bg-line-deep" />
            </View>
            <View className={`flex-1 ${color}`} />
          </View>
        ))}
      </Animated.View>
      <MotionView
        entering={SLIDE_IN}
        className="absolute inset-x-0 items-center"
        style={{ bottom: -width * CAT_RATIO * 0.42 }}
      >
        <Cat width={width} arm="down" smile={false} />
      </MotionView>
    </View>
  );
}

/** One round of the whole app with pretend coins: get stopped, earn, buy a break, and get stopped again. */
export function Practice({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState<"phone" | "stopped" | "glass" | "break" | "over">("phone");
  const [app, setApp] = useState<App>(APPS[0]);
  switch (step) {
    case "phone":
      return (
        <PretendPhone
          onOpen={(opened) => {
            setApp(opened);
            setStep("stopped");
          }}
        />
      );
    case "stopped":
      return (
        <Stopped
          key={step}
          title={t("blocking.overlayTitle")}
          note={t("practice.locked", { app: app.name })}
          pose={{ arm: "stop", smile: false }}
          action={t("practice.show")}
          onPress={() => setStep("glass")}
        />
      );
    case "glass":
      return <PretendGlass onBuy={() => setStep("break")} />;
    case "break":
      return <PretendBreak app={app} onOver={() => setStep("over")} />;
    case "over":
      return (
        <Stopped
          key={step}
          title={t("practice.over")}
          note={t("practice.whole")}
          pose={{ arm: "wave", eyes: "happy" }}
          action={t("practice.around")}
          onPress={onDone}
        />
      );
  }
}
