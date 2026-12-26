import { Canvas, Fill, ImageShader, Shader, Skia, useImage } from "@shopify/react-native-skia";
import type { SkRuntimeEffect } from "@shopify/react-native-skia";
import { differenceInCalendarDays } from "date-fns";
import { useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import { useUniwind } from "uniwind";

import { useGrow } from "@/motion";
import { SHADERS } from "@/scene-shaders";
import { SCENES, useSettings } from "@/settings";
import type { SceneName } from "@/settings";
import { useEverySecond } from "@/time";
import { SafeArea } from "@/ui";

import morning from "../assets/alpine-morning.jpg";
import twilight from "../assets/alpine-twilight.jpg";

/** Where the sun or moon starts, just above the land or water, as a part of the screen height. */
const RISES_FROM: Record<SceneName, number> = { lake: 0.45, ocean: 0.51, aurora: 0.42, desert: 0.43 };
/** Where it is once the day's goal is reached. */
const TOP = 0.18;
const ORB = 28;

/** The sun by day and the moon by night. */
function Orb({ dark, height, from }: { dark: boolean; height: number; from: number }) {
  const climbed = useGrow(height, { duration: 1400 });
  const screen = useWindowDimensions().height;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: climbed.get() * screen * (TOP - from) }],
  }));
  return (
    <Animated.View
      entering={FadeIn.duration(400)}
      style={[
        {
          position: "absolute",
          right: 16,
          top: screen * from,
          width: ORB,
          height: ORB,
          borderRadius: ORB / 2,
          overflow: "hidden",
          backgroundColor: dark ? "#AAB6CF" : "#FFF6DF",
        },
        style,
      ]}
    >
      {dark ? (
        <View
          style={{
            width: ORB,
            height: ORB,
            marginLeft: -8,
            borderRadius: ORB / 2,
            backgroundColor: "#DFE6F5",
          }}
        />
      ) : null}
    </Animated.View>
  );
}

/** Half the width and height, so a quarter of the pixels. Soft shapes hide it, and it saves battery. */
const DETAIL = 0.5;
const FRAME_MS = 1000 / 30;
/** Starts over before the seconds get too large for the shader to tell small steps apart. */
const LOOP_MS = 60 * 60_000;
/** What a scene that does not move shows. */
const STILL_SECONDS = 24;

const effects: Partial<Record<SceneName, SkRuntimeEffect>> = {};
const effectOf = (name: SceneName) => {
  const effect = effects[name] ?? Skia.RuntimeEffect.Make(SHADERS[name]);
  if (!effect) {
    throw new Error(`The ${name} background does not compile`);
  }
  effects[name] = effect;
  return effect;
};

/** The seconds since some moment that is the same for every scene, so one can take over from another. */
const useSeconds = (moving: boolean) => {
  const seconds = useSharedValue(STILL_SECONDS);
  const frames = useFrameCallback(({ timestamp }) => {
    const next = (Math.floor(timestamp / FRAME_MS) * FRAME_MS) % LOOP_MS;
    seconds.set(next / 1000);
  }, false);
  useEffect(() => {
    frames.setActive(moving);
  }, [frames, moving]);
  return seconds;
};

/** One background at a given size. It stands still while its screen is hidden. */
export function SceneArt({
  name,
  width,
  height,
  still = false,
}: {
  name: SceneName;
  width: number;
  height: number;
  still?: boolean;
}) {
  const dark = useUniwind().theme === "dark";
  const focused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const moving = focused && !reducedMotion && !still;
  const seconds = useSeconds(moving);
  const size = { width: Math.ceil(width * DETAIL), height: Math.ceil(height * DETAIL) };
  const uniforms = useDerivedValue(() => ({
    size: [size.width, size.height],
    time: seconds.get(),
    dark: dark ? 1 : 0,
  }));
  const picture = useImage(name === "lake" ? (dark ? twilight : morning) : null);
  if (name === "lake" && !picture) {
    return null;
  }
  return (
    <Canvas opaque style={{ ...size, transform: [{ scale: 1 / DETAIL }], transformOrigin: "top left" }}>
      <Fill>
        <Shader source={effectOf(name)} uniforms={uniforms}>
          {picture ? (
            <ImageShader image={picture} fit="cover" x={0} y={0} width={size.width} height={size.height} />
          ) : null}
        </Shader>
      </Fill>
    </Canvas>
  );
}

const sceneOfToday = () => SCENES[differenceInCalendarDays(Date.now(), 0) % SCENES.length] ?? "lake";

/** The scene they chose, or the one for today. */
const useSceneName = () => {
  const background = useSettings((settings) => settings.background);
  const today = useEverySecond(sceneOfToday);
  return background === "daily" ? today : background;
};

/** The live background behind a screen, by day in the light theme and at night in the dark one. */
export function Scene({
  climbed,
}: {
  /** How far up the sun or moon is, from 0 to 1. Without it there is none. */
  climbed?: number | undefined;
}) {
  const dark = useUniwind().theme === "dark";
  const { width, height } = useWindowDimensions();
  const name = useSceneName();
  return (
    <View pointerEvents="none" className="absolute inset-0 overflow-hidden bg-canvas">
      <SceneArt name={name} width={width} height={height} />
      {climbed === undefined ? null : <Orb dark={dark} height={climbed} from={RISES_FROM[name]} />}
    </View>
  );
}

/** Behind a sheet, which dims it. The status bar icons are light because of that. */
export function SceneBackdrop({ children }: { children?: ReactNode }) {
  const focused = useIsFocused();
  return (
    <View className="absolute inset-0">
      {/* Another page can open on top of the sheet, and then this must not decide its icons. */}
      {focused ? <StatusBar style="light" /> : null}
      <Scene />
      {children}
    </View>
  );
}

/** Three sections spread over the height of the scene. Scrolls when they do not fit. */
export function ScenePage({
  climbed,
  header,
  children,
  footer,
  pinned,
}: {
  climbed?: number;
  header: ReactNode;
  children: ReactNode;
  footer: ReactNode;
  /** Stays at the bottom of the screen, whatever the rest does. */
  pinned?: ReactNode;
}) {
  return (
    <View className="flex-1 bg-canvas">
      <Scene climbed={climbed} />
      <SafeArea className="flex-1">
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "space-between",
            gap: 24,
            paddingHorizontal: 20,
            paddingVertical: 24,
          }}
        >
          <View>{header}</View>
          <View>{children}</View>
          <View className="gap-2">{footer}</View>
        </ScrollView>
        {pinned ? <View className="px-5 pb-6">{pinned}</View> : null}
      </SafeArea>
    </View>
  );
}
