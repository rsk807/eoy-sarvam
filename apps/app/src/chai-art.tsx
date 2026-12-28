import { LinearGradient as Gradient } from "expo-linear-gradient";
import { useIsFocused } from "expo-router";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { useUniwind } from "uniwind";

// The stall is a picture, so its colours are its own. The sky and the wood have a day and a night.
const DAY = {
  sky: ["#FFE9CF", "#FFD2A8", "#FFB98A"],
  wood: "#B87443",
  edge: "#DD9F6C",
  glass: "#FFFFFF80",
} as const;
const NIGHT = {
  sky: ["#2B1C4D", "#8B3B5E", "#F08A4B"],
  wood: "#7A4524",
  edge: "#B87443",
  glass: "#FFFFFF33",
} as const;
const useLook = () => (useUniwind().theme === "dark" ? NIGHT : DAY);

const POST = "#6B3F1F";
const CLOTH = ["#F0592B", "#FFF1DC"];
const TEA = "#B86A30";

export const FILL = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;

/** Runs from 0 to 1 and back, or from 0 to 1 again and again, while the screen is open. */
const useLoop = (duration: number, back = true) => {
  const focused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const moving = focused && !reducedMotion;
  const value = useSharedValue(0);
  useEffect(() => {
    if (moving) {
      const easing = back ? Easing.inOut(Easing.quad) : Easing.linear;
      value.set(withRepeat(withTiming(1, { duration, easing }), -1, back));
    }
    return () => cancelAnimation(value);
  }, [value, moving, duration, back]);
  return value;
};

export function Sky() {
  return <Gradient colors={useLook().sky} locations={[0, 0.5, 0.8]} style={FILL} />;
}

const STRIPES = Array.from({ length: 9 }, (_, index) => index);
const AWNING_HEIGHT = 52;

function Stripe({ index, width, wind }: { index: number; width: number; wind: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scaleY: 0.96 + 0.05 * Math.sin((wind.get() * 2 + index * 0.18) * Math.PI) }],
  }));
  return (
    <Animated.View
      style={[
        {
          width,
          height: AWNING_HEIGHT,
          borderBottomLeftRadius: width / 2,
          borderBottomRightRadius: width / 2,
          backgroundColor: CLOTH[index % 2],
          transformOrigin: "top",
        },
        style,
      ]}
    />
  );
}

/** The two halves take turns. */
const BULBS = { even: [24, 116, 208, 300], odd: [70, 162, 254, 340] };
/** The wire hangs in two bows, in a drawing that is 360 wide. */
const wireAt = (x: number) => 12 + 11 * Math.abs(Math.sin((x / 180) * Math.PI));

function Bulbs({ at }: { at: Array<number> }) {
  return (
    <Svg style={FILL} viewBox="0 0 360 40">
      {at.map((x) => (
        <Circle key={x} cx={x} cy={wireAt(x) + 5} r={5.5} fill="#FFE08A" />
      ))}
    </Svg>
  );
}

/** They hold up the cloth. The cat stands in front of them, and the cloth hangs in front of the cat. */
export function Posts({ top, floor }: { top: number; floor: number }) {
  const post = {
    position: "absolute",
    top: top + 20,
    height: floor - top - 20,
    width: 12,
    backgroundColor: POST,
  } as const;
  return (
    <>
      <View style={[post, { left: 14 }]} />
      <View style={[post, { right: 14 }]} />
    </>
  );
}

/** The cloth above the stall and the lights below it. */
export function Awning({ width, top }: { width: number; top: number }) {
  const wind = useLoop(2600, false);
  const light = useLoop(900);
  const even = useAnimatedStyle(() => ({ opacity: 1 - light.get() * 0.65 }));
  const odd = useAnimatedStyle(() => ({ opacity: 0.35 + light.get() * 0.65 }));
  return (
    <View pointerEvents="none" style={FILL}>
      <View style={{ position: "absolute", top: top + AWNING_HEIGHT - 6, width, height: width * 0.11 }}>
        <Svg style={FILL} viewBox="0 0 360 40">
          <Path d="M0 12Q90 34 180 12Q270 34 360 12" stroke="#2B1405" strokeWidth={2} fill="none" />
        </Svg>
        <Animated.View style={[FILL, even]}>
          <Bulbs at={BULBS.even} />
        </Animated.View>
        <Animated.View style={[FILL, odd]}>
          <Bulbs at={BULBS.odd} />
        </Animated.View>
      </View>
      <View style={{ position: "absolute", top, flexDirection: "row" }}>
        {STRIPES.map((index) => (
          <Stripe key={index} index={index} width={width / STRIPES.length} wind={wind} />
        ))}
      </View>
    </View>
  );
}

export function Counter({ top, children }: { top: number; children?: ReactNode }) {
  const { wood, edge } = useLook();
  return (
    <View
      style={[FILL, { top, backgroundColor: wood, borderTopWidth: 14, borderTopColor: edge }]}
      pointerEvents="box-none"
    >
      {children}
    </View>
  );
}

const FLAMES = ["#3AA0FF", "#FF9D2E", "#3AA0FF", "#FF9D2E", "#3AA0FF"];

function Flame({ index, flicker }: { index: number; flicker: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const height = index % 2 === 0 ? flicker.get() : 1 - flicker.get();
    return { transform: [{ scaleY: 1 + height * 0.45 }] };
  });
  return (
    <Animated.View
      style={[
        { width: 11, height: 17, borderRadius: 6, backgroundColor: FLAMES[index], transformOrigin: "bottom" },
        style,
      ]}
    />
  );
}

/** The fire is as strong as `heat`, from 0 to 1. */
export function Stove({ heat }: { heat: SharedValue<number> }) {
  const flicker = useLoop(160);
  const style = useAnimatedStyle(() => ({ opacity: heat.get() }));
  return (
    <View className="items-center">
      <Animated.View style={[{ flexDirection: "row", gap: 3, marginBottom: -5 }, style]}>
        {FLAMES.map((color, index) => (
          <Flame key={`${color} ${index}`} index={index} flicker={flicker} />
        ))}
      </Animated.View>
      <View
        style={{
          width: 104,
          height: 34,
          borderTopLeftRadius: 8,
          borderTopRightRadius: 8,
          backgroundColor: "#2F3442",
        }}
      />
    </View>
  );
}

export const PAN = { width: 132, height: 62, lip: { x: 10, y: 14 } };

/** What is in it turns from milk to tea as `brew` goes from 0 to 1. */
export function Pan({ brew }: { brew: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: brew.get() }));
  const inside = { cx: 48, cy: 13, rx: 36, ry: 5.5 };
  return (
    <View style={{ width: PAN.width, height: PAN.height }}>
      <Svg style={FILL} viewBox="0 0 132 62">
        <Path d="M88 18h42" stroke="#3A3F4D" strokeWidth={10} strokeLinecap="round" />
        <Path d="M6 12H90V38Q90 58 70 58H26Q6 58 6 38Z" fill="#AAB2C2" />
        <Path d="M6 12H20V58Q6 56 6 38Z" fill="#D2D8E3" />
        <Ellipse cx={48} cy={12} rx={42} ry={8} fill="#8791A5" />
        <Ellipse {...inside} fill="#F1E6D6" />
      </Svg>
      <Animated.View style={[FILL, style]}>
        <Svg style={FILL} viewBox="0 0 132 62">
          <Ellipse {...inside} fill={TEA} />
        </Svg>
      </Animated.View>
    </View>
  );
}

export function Bell() {
  return (
    <Svg width={52} height={34} viewBox="0 0 52 34">
      <Rect x={2} y={28} width={48} height={6} rx={3} fill="#7A4D08" />
      <Path d="M6 27a20 20 0 0 1 40 0Z" fill="#FFC53D" />
      <Rect x={22} y={1} width={8} height={8} rx={4} fill="#FFC53D" />
    </Svg>
  );
}

function Puff({ order, rise, size }: { order: number; rise: SharedValue<number>; size: number }) {
  const style = useAnimatedStyle(() => {
    const part = (rise.get() + order / 3) % 1;
    return {
      opacity: Math.sin(part * Math.PI) * 0.6,
      transform: [
        { translateX: (order - 1) * size * 0.8 + part * size * 0.4 },
        { translateY: -part * size * 2.4 },
        { scale: 0.7 + part * 0.7 },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: "absolute", width: size, height: size * 2 }, style]}>
      <Svg style={FILL} viewBox="0 0 20 40">
        <Defs>
          <RadialGradient id="steam" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.9} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={10} cy={20} rx={10} ry={20} fill="url(#steam)" />
      </Svg>
    </Animated.View>
  );
}

/** Three puffs, one after the other. The box around them is where they start. */
export function Steam({ size = 24 }: { size?: number }) {
  const rise = useLoop(3000, false);
  return (
    <View pointerEvents="none" style={{ width: size, height: size * 2 }}>
      {[0, 1, 2].map((order) => (
        <Puff key={order} order={order} rise={rise} size={size} />
      ))}
    </View>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** How much narrower the glass is at the bottom, on each side. */
const TAPER = 0.15;

/** The part of the glass between two heights, which are measured from the top. */
const slice = (width: number, height: number, from: number, to: number) => {
  "worklet";
  const edge = (y: number) => TAPER * width * (y / height);
  return `M${edge(from)} ${from}L${width - edge(from)} ${from}L${width - edge(to)} ${to}L${edge(to)} ${to}Z`;
};

/** A chai glass that is full to `level`, from 0 to 1. */
export function ChaiGlass({
  width,
  height,
  level,
}: {
  width: number;
  height: number;
  level: SharedValue<number>;
}) {
  const { glass } = useLook();
  const line = Math.max(2, width / 60);
  const tea = useAnimatedProps(() => ({
    d: slice(width, height, height * (1 - level.get()), height),
  }));
  const foam = useAnimatedProps(() => {
    const top = height * (1 - level.get());
    return { d: slice(width, height, top, Math.min(height, top + line * 2)) };
  });
  const ribs = Array.from({ length: 11 }, (_, index) => (index + 1) / 12);
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="tea" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E2A467" />
          <Stop offset="1" stopColor={TEA} />
        </LinearGradient>
      </Defs>
      <Path d={slice(width, height, 0, height)} fill={glass} />
      <AnimatedPath animatedProps={tea} fill="url(#tea)" />
      <AnimatedPath animatedProps={foam} fill="#F4CF9F" />
      {ribs.map((part) => (
        <Path
          key={part}
          d={`M${width * part} 0L${width * (TAPER + part * (1 - 2 * TAPER))} ${height}`}
          stroke="#FFFFFF"
          strokeOpacity={0.2}
          strokeWidth={line}
        />
      ))}
      <Path d={`M0 ${line / 2}H${width}`} stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={line} />
    </Svg>
  );
}

/** How high a full glass is. */
export const FULL = 0.88;
/** What runs from the pan into the glass. */
export const STREAM = { width: 8, color: "#CF8748" };
