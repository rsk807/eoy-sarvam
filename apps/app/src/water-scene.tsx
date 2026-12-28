import { Canvas, Fill, ImageShader, Shader, Skia, useImage } from "@shopify/react-native-skia";
import type { SkRuntimeEffect } from "@shopify/react-native-skia";
import { useIsFocused } from "expo-router";
import { useEffect, useEffectEvent } from "react";
import { View, useWindowDimensions } from "react-native";
import {
  GestureDetector,
  usePanGesture,
  useSimultaneousGestures,
  useTapGesture,
} from "react-native-gesture-handler";
import {
  SensorType,
  useAnimatedSensor,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import type { SharedValue, Value3D } from "react-native-reanimated";
import { scheduleOnUI } from "react-native-worklets";
import { useUniwind } from "uniwind";

import {
  CAT_LIFT,
  CAT_SIZE,
  MAX_BUBBLES,
  MAX_DROPS,
  MAX_RIPPLES,
  NO_DIGIT,
  SKY,
  SWELL,
  WIDTH,
  createWater,
  digitsOf,
  poke,
  pour,
  ripple,
  step,
} from "@/water-float";
import type { Place, Water } from "@/water-float";
import { WATER_SHADER } from "@/water-shader";

import cats from "../assets/water-cat.png";
import day from "../assets/water-day.jpg";
import numbers from "../assets/water-digits.png";
import night from "../assets/water-night.jpg";

/** Two thirds of the width and height, which is less than half of the pixels. */
const DETAIL = 2 / 3;
/** A little less than 1/60, so that a fast screen skips every other frame and a normal one skips none. */
const SCREEN_FRAME = 0.0155;
/** Half as often on Home, where it is small and always there. */
const CARD_FRAME = 0.031;
const LONGEST_STEP = 0.033;
/** How much higher the lower side gets for each m/s² of gravity along the screen. */
const TILT = 9;
const MOST_TILT = 44;
const STIR_SECONDS = 0.09;
/** Starts over before the seconds get too large for the shader to tell small steps apart. */
const LOOP_MS = 60 * 60_000;

const rgb = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255);
const paletteOf = (
  colors: Record<"light" | "middle" | "deep" | "digitTop" | "digitFoot" | "digitSide", string>,
) => ({
  light: rgb(colors.light),
  middle: rgb(colors.middle),
  deep: rgb(colors.deep),
  digitTop: rgb(colors.digitTop),
  digitFoot: rgb(colors.digitFoot),
  digitSide: rgb(colors.digitSide),
});
/** Water in the evening colours of the desert. */
const NIGHT = paletteOf({
  light: "#ffc4cf",
  middle: "#8a55c4",
  deep: "#1d1248",
  digitTop: "#fff8ee",
  digitFoot: "#ffd9c2",
  digitSide: "#c98aa0",
});
const DAY = paletteOf({
  light: "#ffd9d6",
  middle: "#d98bc0",
  deep: "#7d55b5",
  digitTop: "#5b3a94",
  digitFoot: "#3a2168",
  digitSide: "#2a164f",
});

let compiled: SkRuntimeEffect | undefined;
const waterEffect = () => {
  compiled ??= Skia.RuntimeEffect.Make(WATER_SHADER) ?? undefined;
  if (!compiled) {
    throw new Error("The water does not compile");
  }
  return compiled;
};

/** A list of a fixed length for the shader, with zeros for what is not there. */
const flat = <Item,>(
  items: Array<Item>,
  most: number,
  parts: number,
  read: (item: Item) => Array<number>,
) => {
  "worklet";
  const numbersOf = items.slice(0, most).flatMap((item) => read(item));
  return [...numbersOf, ...Array.from({ length: most * parts - numbersOf.length }, () => 0)];
};

const HIDDEN = [0, 0, 0, NO_DIGIT];

const pictureOf = (water: Water) => {
  "worklet";
  const { cat, digits } = water;
  const shown = digitsOf(water.shown);
  const [tens, ones] = digits.map(({ x, y, turn }, index) => [x, y, turn, shown[index] ?? NO_DIGIT]);
  return {
    time: water.seconds,
    level: water.level,
    tilt: water.tilt,
    swell: SWELL,
    lift: water.lift,
    murk: water.murk,
    ripples: flat(water.ripples, MAX_RIPPLES, 3, ({ x, age, power }) => [x, age, power]),
    drops: flat(water.drops, MAX_DROPS, 4, ({ x, y, r, vy }) => [x, y, r, Math.min(1, Math.abs(vy) / 975)]),
    bubbles: flat(water.bubbles, MAX_BUBBLES, 3, ({ x, y, r }) => [x, y, r]),
    catAt: [cat.x, cat.y - CAT_LIFT, cat.turn, CAT_SIZE],
    smile: cat.smile > 0 || cat.blink < 0 ? 1 : 0,
    tens: tens ?? HIDDEN,
    ones: ones ?? HIDDEN,
  };
};

export type WaterWorld = {
  water: SharedValue<Water>;
  picture: SharedValue<ReturnType<typeof pictureOf>>;
  /** Lets a drop fall. The water rises when it lands, or once the glass is counted if that takes longer. */
  drop: () => void;
};

const useMoving = () => {
  const focused = useIsFocused();
  const still = useReducedMotion();
  return focused && !still;
};

/** The water for this many glasses, which fill this part of the day's goal. */
export const useWater = (
  { glasses, filled }: { glasses: number; filled: number },
  { height, empty, full, catAt, lift, murk }: Place,
): WaterWorld => {
  const moving = useMoving();
  const first = () => createWater({ glasses, filled }, { height, empty, full, catAt, lift, murk });
  const water = useSharedValue(first());
  const picture = useSharedValue(pictureOf(first()));
  useEffect(() => {
    scheduleOnUI(() => {
      "worklet";
      const place = { height, empty, full, catAt, lift, murk };
      const now = water.get();
      if (moving) {
        now.place = place;
        now.next = { glasses, filled };
        return;
      }
      // Nothing moves it there, so it has to be there at once.
      const settled = createWater({ glasses, filled }, place);
      settled.seconds = now.seconds;
      water.set(settled);
      picture.set(pictureOf(settled));
    });
  }, [water, picture, glasses, filled, height, empty, full, catAt, lift, murk, moving]);
  const drop = () => {
    if (moving) {
      scheduleOnUI(() => {
        "worklet";
        pour(water.get());
      });
    }
  };
  return { water, picture, drop };
};

/** Keeps the water moving while its screen is open. */
const useFlow = ({ water, picture }: WaterWorld, frameSeconds: number, gravity?: SharedValue<Value3D>) => {
  const moving = useMoving();
  const waited = useSharedValue(0);
  const frames = useFrameCallback(({ timestamp, timeSincePreviousFrame }) => {
    const passed = waited.get() + (timeSincePreviousFrame ?? 0) / 1000;
    if (passed < frameSeconds) {
      waited.set(passed);
      return;
    }
    waited.set(0);
    const now = water.get();
    // One clock for the card and the screen, so that the waves carry on when one takes over from the other.
    now.seconds = (timestamp % LOOP_MS) / 1000;
    if (gravity) {
      // Positive when the right side is lower. The water gathers there, so it stands higher on that side.
      now.tiltTo = Math.min(MOST_TILT, Math.max(-MOST_TILT, -gravity.get().x * TILT));
    }
    step(now, Math.min(LONGEST_STEP, passed));
    picture.set(pictureOf(now));
  }, false);
  useEffect(() => {
    frames.setActive(moving);
  }, [frames, moving]);
};

function WaterArt({
  picture,
  width,
  height,
  detail,
  onReady,
}: Pick<WaterWorld, "picture"> & {
  width: number;
  height: number;
  /** Which part of the width and height is really drawn. */
  detail: number;
  /** Called once there is something to see. */
  onReady?: (() => void) | undefined;
}) {
  const dark = useUniwind().theme === "dark";
  const size = { width: Math.ceil(width * detail), height: Math.ceil(height * detail) };
  const sky = Math.max(size.height, (size.width * SKY) / WIDTH);
  const palette = dark ? NIGHT : DAY;
  const uniforms = useDerivedValue(() => ({
    ...picture.get(),
    ...palette,
    sky: [size.width, sky],
    scale: size.width / WIDTH,
  }));
  const scene = useImage(dark ? night : day);
  const cat = useImage(cats);
  const digits = useImage(numbers);
  const ready = scene !== null && cat !== null && digits !== null;
  const report = useEffectEvent(() => onReady?.());
  useEffect(() => {
    if (ready) {
      report();
    }
  }, [ready]);
  if (!ready) {
    return null;
  }
  // Not opaque, because Android would draw it on a layer of its own that cannot fade or have round corners.
  return (
    <Canvas style={{ ...size, transform: [{ scale: 1 / detail }], transformOrigin: "top left" }}>
      <Fill>
        <Shader source={waterEffect()} uniforms={uniforms}>
          <ImageShader image={scene} fit="cover" x={0} y={0} width={size.width} height={sky} />
          <ImageShader image={cat} />
          <ImageShader image={digits} />
        </Shader>
      </Fill>
    </Canvas>
  );
}

/** Fills the screen with the water. A finger stirs it, and a tap pushes the cat or a digit. */
export function WaterScene({ world, onReady }: { world: WaterWorld; onReady: () => void }) {
  const { water, picture } = world;
  const { width, height } = useWindowDimensions();
  const gravity = useAnimatedSensor(SensorType.GRAVITY);
  const moving = useMoving();
  useFlow(world, SCREEN_FRAME, gravity.sensor);
  const stirred = useSharedValue(0);
  const unit = width / WIDTH;
  const tap = useTapGesture({
    enabled: moving,
    onActivate: ({ x, y }) => poke(water.get(), x / unit, y / unit),
  });
  const stir = usePanGesture({
    enabled: moving,
    onUpdate: ({ x, velocityX, velocityY }) => {
      const now = water.get();
      if (now.seconds - stirred.get() > STIR_SECONDS) {
        stirred.set(now.seconds);
        ripple(now, x / unit, Math.min(7, Math.hypot(velocityX, velocityY) / 140));
      }
    },
  });
  const gestures = useSimultaneousGestures(tap, stir);
  return (
    <GestureDetector gesture={gestures}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="absolute inset-0"
      >
        <WaterArt picture={picture} width={width} height={height} detail={DETAIL} onReady={onReady} />
      </View>
    </GestureDetector>
  );
}

/** The same water behind a card, with only the cat in it. */
export function WaterTank({ world, width, height }: { world: WaterWorld; width: number; height: number }) {
  useFlow(world, CARD_FRAME);
  return <WaterArt picture={world.picture} width={width} height={height} detail={1} />;
}
