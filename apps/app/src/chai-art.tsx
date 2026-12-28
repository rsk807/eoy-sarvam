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
  contour: "#8A451E80",
  tea: ["#EDB681", "#B86A30"],
} as const;
const NIGHT = {
  sky: ["#2B1C4D", "#8B3B5E", "#F08A4B"],
  wood: "#7A4524",
  edge: "#B87443",
  glass: "#FFFFFF33",
  contour: "#FFFFFF8C",
  tea: ["#C27A3C", "#85441A"],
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

/** Its top is where the pan stands. */
export const STOVE = { width: 104, height: 46 };
/** The burner, in the drawing of the stove. */
const BURNER = { x: 52, y: 19 };
const FLAME_TOP = 14;

/** One tongue of fire on the burner. Its tip bends to the middle, under the pan. */
const tongue = (offset: number, width: number, height: number) => {
  const { x, y } = BURNER;
  const [foot, tip, top] = [x + offset, x + offset * 0.86, y - height];
  return (
    `M${foot} ${y}C${foot - width} ${y - height * 0.2} ${foot - width * 0.5} ${y - height * 0.55} ${tip} ${top}` +
    `C${foot + width * 0.5} ${y - height * 0.55} ${foot + width} ${y - height * 0.2} ${foot} ${y}Z`
  );
};

/** The outer flames are gas blue and the ones inside are warm. Each layer flickers at its own time. */
const FLAMES = [
  { colors: ["#5FD0FF", "#1E88FF"], phase: 0, d: [-24, -8, 8, 24].map((x) => tongue(x, 7, 21)).join("") },
  { colors: ["#5FD0FF", "#1E88FF"], phase: 0.4, d: [-16, 0, 16].map((x) => tongue(x, 7, 24)).join("") },
  { colors: ["#FFE07D", "#FF9F2E"], phase: 0.65, d: [-20, -4, 12].map((x) => tongue(x, 4.5, 13)).join("") },
  { colors: ["#FFE07D", "#FF9F2E"], phase: 0.2, d: [-12, 4, 20].map((x) => tongue(x, 4.5, 15)).join("") },
] as const;

type FlameProps = (typeof FLAMES)[number] & { flicker: SharedValue<number> };

function Flame({ colors, phase, d, flicker }: FlameProps) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scaleY: 0.94 + 0.14 * Math.sin((flicker.get() + phase) * 2 * Math.PI) }],
  }));
  return (
    <Animated.View style={[FILL, { transformOrigin: "bottom" }, style]}>
      <Svg style={FILL} viewBox={`0 ${-FLAME_TOP} ${STOVE.width} ${FLAME_TOP + BURNER.y}`}>
        <Defs>
          <LinearGradient id="flame" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <Path d={d} fill="url(#flame)" fillOpacity={0.92} />
      </Svg>
    </Animated.View>
  );
}

/** The fire is as strong as `heat`, from 0 to 1. */
export function Stove({ heat }: { heat: SharedValue<number> }) {
  const flicker = useLoop(620, false);
  const fire = useAnimatedStyle(() => ({
    opacity: heat.get(),
    transform: [{ scaleY: 0.4 + 0.6 * heat.get() }],
  }));
  const glow = useAnimatedStyle(() => ({ opacity: heat.get() }));
  return (
    <View style={{ width: STOVE.width, height: STOVE.height }}>
      <Animated.View style={[{ position: "absolute", top: -26, left: -14, right: -14, height: 58 }, glow]}>
        <Svg style={FILL} viewBox="0 0 132 58">
          <Defs>
            <RadialGradient id="glow" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor="#FFB547" stopOpacity={0.7} />
              <Stop offset="0.6" stopColor="#FF9F2E" stopOpacity={0.22} />
              <Stop offset="1" stopColor="#FF9F2E" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={66} cy={29} rx={66} ry={29} fill="url(#glow)" />
        </Svg>
      </Animated.View>
      <Animated.View
        style={[
          { position: "absolute", top: -FLAME_TOP, left: 0, right: 0, height: FLAME_TOP + BURNER.y },
          { transformOrigin: "bottom" },
          fire,
        ]}
      >
        {FLAMES.map((flame) => (
          <Flame key={flame.phase} {...flame} flicker={flicker} />
        ))}
      </Animated.View>
      <Svg style={FILL} viewBox="0 0 104 46">
        <Path
          d="M16 23V4.5Q16 1.5 19 1.5H31M88 23V4.5Q88 1.5 85 1.5H73"
          stroke="#5B6377"
          strokeWidth={3}
          strokeLinecap="round"
          fill="none"
        />
        <Rect x={24} y={17} width={56} height={6} rx={3} fill="#8791A5" />
        <Rect x={26} y={17} width={52} height={2} rx={1} fill="#D2D8E3" />
        <Path d="M0 46V30Q0 22 8 22H96Q104 22 104 30V46Z" fill="#2F3442" />
        <Path d="M3 26Q5 23.5 8 23.5H96Q99 23.5 101 26" stroke="#5B6377" strokeWidth={1.5} fill="none" />
        <Circle cx={52} cy={35} r={6} fill="#AAB2C2" />
        <Path d="M52 30.5V35" stroke="#2F3442" strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/** The pot is around `center` and stands on `foot`. The handle is on its right. */
export const PAN = { width: 120, height: 62, center: 48, foot: 58, lip: { x: 10, y: 14 } };

/** What is in it turns from milk to tea as `brew` goes from 0 to 1. */
export function Pan({ brew }: { brew: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: brew.get() }));
  const inside = { cx: 48, cy: 13, rx: 36, ry: 5.5 };
  return (
    <View style={{ width: PAN.width, height: PAN.height }}>
      <Svg style={FILL} viewBox="0 0 120 62">
        <Path d="M88 18h26" stroke="#3A3F4D" strokeWidth={10} strokeLinecap="round" />
        <Path d="M6 12H90V38Q90 58 70 58H26Q6 58 6 38Z" fill="#AAB2C2" />
        <Path d="M6 12H20V58Q6 56 6 38Z" fill="#D2D8E3" />
        <Ellipse cx={48} cy={12} rx={42} ry={8} fill="#8791A5" />
        <Ellipse {...inside} fill="#F1E6D6" />
      </Svg>
      <Animated.View style={[FILL, style]}>
        <Svg style={FILL} viewBox="0 0 120 62">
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
/** Half the height of the rim, which is seen a little from above, as a part of the width. */
const RIM = 0.045;
/** The thick glass below the tea, as a part of the height. */
export const BASE = 0.1;
const FLUTES = 7;

/** A flat circle. It is not an arc, because an arc without a height is drawn as a full circle. */
const oval = (x: number, y: number, rx: number, ry: number) => {
  "worklet";
  const [kx, ky] = [rx * 0.55, ry * 0.55];
  return (
    `M${x - rx} ${y}C${x - rx} ${y - ky} ${x - kx} ${y - ry} ${x} ${y - ry}` +
    `C${x + kx} ${y - ry} ${x + rx} ${y - ky} ${x + rx} ${y}` +
    `C${x + rx} ${y + ky} ${x + kx} ${y + ry} ${x} ${y + ry}` +
    `C${x - kx} ${y + ry} ${x - rx} ${y + ky} ${x - rx} ${y}Z`
  );
};

/**
 * The part of the glass between two heights, which are measured from the top. Its lower corners are round.
 * It is open at the top, so that a line around it does not cross the rim.
 */
const slice = (width: number, height: number, from: number, to: number, inset = 0) => {
  "worklet";
  const edge = (y: number) => inset + TAPER * width * (y / height);
  const round = Math.min(width * 0.09, to - from);
  const [left, right] = [edge(to), width - edge(to)];
  return (
    `M${width - edge(from)} ${from}L${width - edge(to - round)} ${to - round}Q${right} ${to} ${right - round} ${to}` +
    `L${left + round} ${to}Q${left} ${to} ${edge(to - round)} ${to - round}L${edge(from)} ${from}`
  );
};

/**
 * The flutes at the bottom of the glass, below the time that is left of a break.
 * The ones at the sides are narrower, because the glass is round.
 */
const flutes = (width: number, height: number, from: number, to: number, inset: number) => {
  const at = (index: number, y: number) => {
    const edge = inset + TAPER * width * (y / height);
    return edge + (width - 2 * edge) * (0.5 - 0.5 * Math.cos((index / FLUTES) * Math.PI));
  };
  const arch = height * 0.05;
  return Array.from({ length: FLUTES }, (_, index) => {
    const [left, right] = [at(index, from + arch), at(index + 1, from + arch)];
    return (
      `M${at(index, to)} ${to}L${left} ${from + arch}Q${(left + right) / 2} ${from - arch} ${right} ${from + arch}` +
      `L${at(index + 1, to)} ${to}`
    );
  });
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
  const { glass, contour, tea: colors } = useLook();
  const line = Math.min(3, Math.max(1, width * 0.03));
  const rim = width * RIM;
  const top = rim + line / 2;
  const floor = height * (1 - BASE);
  const inset = line * 1.2;
  const body = slice(width, height - line / 2, top, height - line / 2, line / 2);
  const tea = useAnimatedProps(() => ({
    d: slice(width, height, floor - (floor - top) * level.get(), floor, inset),
  }));
  const foam = useAnimatedProps(() => {
    const y = floor - (floor - top) * level.get();
    const reach = width / 2 - inset - TAPER * width * (y / height);
    return { d: oval(width / 2, y, reach, rim * 0.8 * Math.min(1, level.get() * 12)) };
  });
  const facets = flutes(width, height, height * 0.67, floor + line, inset);
  // The tea is redrawn while it moves, so the glass around it is drawn apart.
  return (
    <View style={{ width, height }}>
      <Svg style={FILL} width={width} height={height}>
        <Path d={body} fill={glass} />
        <Path d={oval(width / 2, top, width / 2 - line / 2, rim)} fill={glass} />
      </Svg>
      <Svg style={FILL} width={width} height={height}>
        <Defs>
          <LinearGradient id="tea" gradientUnits="userSpaceOnUse" x1={0} y1={top} x2={0} y2={floor}>
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <AnimatedPath animatedProps={tea} fill="url(#tea)" />
        <AnimatedPath animatedProps={foam} fill="#F4CF9F" />
      </Svg>
      <Svg style={FILL} width={width} height={height}>
        <Defs>
          <LinearGradient
            id="flute"
            gradientUnits="userSpaceOnUse"
            x1={0}
            y1={height * 0.66}
            x2={0}
            y2={height * 0.88}
          >
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.12} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.6} />
          </LinearGradient>
        </Defs>
        <Path
          d={slice(width, height, floor, height - line / 2, line / 2)}
          fill="#FFFFFF"
          fillOpacity={0.35}
        />
        {facets.map((d, index) => (
          <Path
            key={d}
            d={d}
            fill="#FFFFFF"
            fillOpacity={index % 2 === 0 ? 0.1 : 0}
            stroke="url(#flute)"
            strokeWidth={line * 0.7}
          />
        ))}
        <Path
          d={`M${width * 0.09} ${height * 0.17}Q${width * 0.12} ${height * 0.13} ${width * 0.15} ${height * 0.17}L${width * 0.175} ${height * 0.72}Z`}
          fill="#FFFFFF"
          fillOpacity={0.6}
        />
        <Path
          d={slice(width, height, top, height - line * 1.4, line * 1.4)}
          stroke="#FFFFFF"
          strokeOpacity={0.5}
          strokeWidth={line * 0.8}
          fill="none"
        />
        <Path d={body} stroke={contour} strokeWidth={line} strokeLinejoin="round" fill="none" />
        <Path
          d={oval(width / 2, top, width / 2 - line / 2, rim)}
          stroke="#FFFFFF"
          strokeOpacity={0.9}
          strokeWidth={line}
          fill="none"
        />
      </Svg>
    </View>
  );
}

/** What a glass of this width leaves on the counter. */
export function GlassShadow({ width }: { width: number }) {
  return (
    <Svg width={width} height={width * 0.2} viewBox="0 0 100 20">
      <Defs>
        <RadialGradient id="shadow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0.4" stopColor="#2B1405" stopOpacity={0.45} />
          <Stop offset="1" stopColor="#2B1405" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={50} cy={10} rx={50} ry={10} fill="url(#shadow)" />
    </Svg>
  );
}

/** How high a full glass is. */
export const FULL = 0.88;
/** What runs from the pan into the glass. */
export const STREAM = { width: 8, color: "#CF8748" };
