import type { Motif, WeekDesign } from "@/week-designs";
import { COLUMN, DRAWINGS, TALLEST, firstAlpine } from "@/week-motifs";
import type { Week } from "@/week-numbers";
import { WIDTH, circle, down, ellipse, glow, mix, path, through, vary } from "@/week-paths";
import type { Mark, Point } from "@/week-paths";
import { skyOf } from "@/week-skies";
import type { Palette } from "@/week-skies";

export const SHAPES = ["story", "post"] as const;
/** A post is square, because Instagram's feed cuts everything else to a square at first. */
export type Shape = (typeof SHAPES)[number];

/** How large the landscape of a post is next to the one of a story. */
const POST_SCALE = 0.75;

/** Where things are, from the top. The shared picture is three times as large. */
export const LAYOUTS = {
  story: {
    height: 640,
    /** Where the ground is. */
    base: 477,
    /** The highest a day gets. Its flag stays below three lines of text. */
    highest: TALLEST,
    heading: 68,
    big: { top: 82, fontSize: 130, lineHeight: 142 },
    bigLong: { top: 100, fontSize: 84, lineHeight: 110 },
    text: { top: 218, fontSize: 28, lineHeight: 33 },
    textWide: { top: 218, fontSize: 21, lineHeight: 28 },
    flat: { top: 98, fontSize: 54, lineHeight: 57 },
    flatWide: { top: 98, fontSize: 38, lineHeight: 50 },
    orb: 104,
    flatOrb: 316,
    /** The middle of a large sun, below the words. */
    lowSun: { x: 292, y: 372, radius: 42 },
    small: 514,
    logo: { top: 590, left: 28 },
  },
  post: {
    height: 360,
    base: 279,
    /** Three quarters of a story, like everything else in the landscape, so nothing looks squashed. */
    highest: TALLEST * POST_SCALE,
    heading: 18,
    big: { top: 34, fontSize: 76, lineHeight: 84 },
    bigLong: { top: 38, fontSize: 58, lineHeight: 76 },
    text: { top: 114, fontSize: 20, lineHeight: 23 },
    textWide: { top: 112, fontSize: 16, lineHeight: 20 },
    flat: { top: 46, fontSize: 40, lineHeight: 44 },
    flatWide: { top: 44, fontSize: 28, lineHeight: 38 },
    orb: 58,
    flatOrb: 120,
    lowSun: { x: 304, y: 204, radius: 32 },
    small: 304,
    logo: { top: 16, right: 28 },
  },
};

const STARS = [
  [22, 0.05, 1],
  [58, 0.1, 0.7],
  [96, 0.035, 1.2],
  [141, 0.085, 0.8],
  [178, 0.03, 1],
  [214, 0.105, 0.7],
  [252, 0.05, 1.3],
  [330, 0.04, 1],
  [348, 0.13, 1.4],
  [306, 0.115, 0.7],
  [338, 0.36, 1],
  [312, 0.42, 0.8],
  [350, 0.5, 1.2],
  [276, 0.39, 0.7],
  [326, 0.57, 0.8],
  [14, 0.62, 0.9],
  [120, 0.7, 0.7],
  [240, 0.68, 1],
  [186, 0.74, 0.8],
] as const;
/** The Plough, at the top beside the words. */
const PLOUGH = [
  [204, 0.075],
  [231, 0.043],
  [254, 0.055],
  [280, 0.066],
  [288, 0.11],
  [326, 0.1],
  [329, 0.045],
] as const;

const cloud = (x: number, y: number, long: number, high: number) =>
  `${path`M${x + high / 2} ${y - high}h${long - high}a${high / 2} ${high / 2} 0 0 1 0 ${high}h${high - long}a${high / 2} ${high / 2} 0 0 1 0 ${-high}Z`}${ellipse(x + long * 0.4, y - high * 0.8, long * 0.2, high * 0.95)}${ellipse(x + long * 0.62, y - high * 0.65, long * 0.16, high * 0.65)}`;

const airOf = (
  air: ReturnType<typeof skyOf>["air"],
  shape: Shape,
  palette: Palette,
  dark: boolean,
  ink: string,
): Array<Mark> => {
  const { light } = palette;
  const { base } = LAYOUTS[shape];
  const isPost = shape === "post";
  // The logo of a post stands at the top right.
  const stars = STARS.filter(([x, y]) => !(isPost && x > 200 && y < 0.2));
  switch (air) {
    case "birds":
      return [
        {
          d: [
            [214, 0.7, 7],
            [234, 0.675, 5],
            [196, 0.665, 4.5],
          ]
            .map(([left = 0, y = 0, s = 0]) => {
              const x = left + (isPost ? 46 : 0);
              return path`M${x - s} ${base * y - s * 0.35}Q${x - s * 0.4} ${base * y - s * 0.6} ${x} ${base * y}Q${x + s * 0.4} ${base * y - s * 0.6} ${x + s} ${base * y - s * 0.35}`;
            })
            .join(""),
          stroke: ink,
          strokeWidth: 1.4,
          opacity: 0.55,
        },
      ];
    case "clouds":
      return [
        {
          d: cloud(-46, base * 0.73, 150, 13) + cloud(196, base * 0.8, 190, 15),
          fill: light,
          opacity: dark ? 0.1 : 0.5,
        },
        {
          d: cloud(222, base * 0.09, 170, 12) + cloud(-70, base * 0.055, 130, 9),
          fill: light,
          opacity: dark ? 0.06 : 0.42,
        },
      ];
    case "rain":
      return [
        {
          d: Array.from({ length: 9 }, (_, index) =>
            ellipse(index * 46 - 4, vary(index) * base * 0.02, 44, base * (0.05 + vary(index + 5) * 0.045)),
          ).join(""),
          fill: dark ? "#3B545A" : "#8FA5AF",
          opacity: dark ? 0.4 : 0.5,
        },
        {
          d: Array.from(
            { length: 34 },
            (_, index) => path`M${((index * 0.618) % 1) * 372} ${base * (0.12 + 0.02 * index)}l-4 13`,
          ).join(""),
          stroke: dark ? light : "#6F8B95",
          strokeWidth: 1,
          opacity: 0.26,
        },
      ];
    case "stars":
      return [
        {
          d: stars.map(([x, y, radius]) => circle(x, y * base, radius)).join(""),
          fill: dark ? "#FFFFFF" : palette.near,
          opacity: dark ? 0.75 : 0.4,
        },
        ...(isPost
          ? []
          : [
              {
                d: `M${PLOUGH.map(([x, y]) => path`${x} ${y * base}`).join("L")}${path`L${PLOUGH[3][0]} ${PLOUGH[3][1] * base}`}`,
                stroke: dark ? light : palette.near,
                strokeWidth: 0.9,
                opacity: 0.45,
              },
              {
                d: PLOUGH.map(([x, y]) => circle(x, y * base, 2)).join(""),
                fill: dark ? "#FFFFFF" : palette.near,
                opacity: dark ? 0.95 : 0.75,
              },
            ]),
      ];
    case "aurora": {
      const curtain = (points: ReadonlyArray<Point>, color: string) =>
        [100, 88, 76, 64, 52, 40, 28, 16].map((strokeWidth) => ({
          d: through(points.map(([x, y]) => [x, y * base])),
          stroke: color,
          strokeWidth: (strokeWidth * base) / LAYOUTS.story.base,
          opacity: dark ? 0.042 : 0.062,
        }));
      const [green, violet] = dark ? ["#3FE0A8", "#8C7BFF"] : ["#6FD3B4", "#B3ACEF"];
      return [
        ...curtain(
          [
            [-60, 0.3],
            [70, 0.2],
            [190, 0.27],
            [300, 0.12],
            [430, 0.16],
          ],
          violet,
        ),
        ...curtain(
          [
            [-60, 0.62],
            [60, 0.5],
            [180, 0.6],
            [290, 0.44],
            [430, 0.5],
          ],
          green,
        ),
        ...(dark
          ? [
              {
                d: stars.map(([x, y, radius]) => circle(x, y * base, radius * 0.9)).join(""),
                fill: "#FFFFFF",
                opacity: 0.6,
              },
            ]
          : []),
      ];
    }
  }
};

const moonAt = (x: number, y: number) =>
  path`M${x + 2} ${y - 18}A18 18 0 1 1 ${x - 17} ${y + 9}A20 20 0 0 0 ${x + 2} ${y - 18}Z`;

const orbOf = (
  design: WeekDesign,
  layout: (typeof LAYOUTS)[Shape],
  palette: Palette,
  dark: boolean,
  flat: boolean,
): Array<Mark> => {
  const [x, y] = [WIDTH - 57, (flat ? layout.flatOrb : layout.orb) + 19];
  const { sun } = skyOf(design.sky);
  if (sun === "low") {
    const { x: middle, y: high, radius } = layout.lowSun;
    return [
      glow(middle, high, radius * 2.6, palette.orb, dark ? 0.5 : 0.45),
      {
        d: circle(middle, high, radius),
        fill: down(
          high - radius,
          high + radius,
          [0, mix(palette.orb, palette.light, 0.35)],
          [1, palette.orb],
        ),
      },
    ];
  }
  if (sun === "veiled") {
    return [
      glow(x, y, 46, palette.orb, dark ? 0.35 : 0.9),
      { d: circle(x, y, 16), fill: palette.orb, opacity: dark ? 0.55 : 0.85 },
    ];
  }
  return dark
    ? [glow(x, y, 48, palette.orb, 0.2), { d: moonAt(x, y), fill: palette.orb }]
    : [glow(x, y, 52, palette.orb, 0.35), { d: circle(x, y, 19), fill: palette.orb }];
};

export type Art = {
  /** The sky and what is in it. The first card has a photo there. */
  sky: Array<Mark>;
  /** The seven days and the ground below them. */
  land: Array<Mark>;
};

/** From the theme: the coin they earned most, and the text. */
type Colors = { accent: string; ink: string };

/** Water, sand and leaves keep some of their own colour under every sky. */
const TINTS: Partial<Record<Motif, { near: string; ground: string; part: number }>> = {
  ocean: { near: "#2F7F9A", ground: "#123F56", part: 0.85 },
  dunes: { near: "#DDA05A", ground: "#784722", part: 0.75 },
  forest: { near: "#3F7D62", ground: "#17402F", part: 0.6 },
  terraces: { near: "#5C9465", ground: "#1F4A33", part: 0.8 },
};
const paletteOf = ({ motif, sky }: WeekDesign, dark: boolean): Palette => {
  const palette = skyOf(sky)[dark ? "dark" : "light"];
  const tint = TINTS[motif];
  if (!tint) {
    return palette;
  }
  // At night a colour is darker than by day.
  const night = (color: string, part: number) =>
    dark ? mix(color, palette.sky[0]?.[1] ?? color, part) : color;
  return {
    ...palette,
    near: mix(palette.near, night(tint.near, 0.5), tint.part),
    ground: mix(palette.ground, night(tint.ground, 0.6), tint.part),
  };
};

/** Everything on the card but its words. */
export const artOf = (
  design: WeekDesign,
  { days, best, flat }: Pick<Week, "days"> & { best?: number | undefined; flat: boolean },
  shape: Shape,
  dark: boolean,
  { accent, ink }: Colors,
): Art => {
  const layout = LAYOUTS[shape];
  const { base, height, highest } = layout;
  const palette = paletteOf(design, dark);
  const haze = palette.sky.at(-1)?.[1] ?? palette.near;
  const most = Math.max(1, ...days);
  const [lowest, top] = flat ? [4, 20] : [12, highest];
  const columns = days.map((coins, index) => ({
    x: COLUMN * (index + 0.5),
    height: lowest + (top - lowest) * (coins / most),
    part: coins / most,
    index,
  }));
  const drawing = {
    days: columns,
    best: best === undefined ? undefined : columns[best],
    flat,
    dark,
    base,
    highest,
    scale: shape === "post" ? POST_SCALE : 1,
    palette,
    haze,
    accent,
    ink,
  };
  const ground = path`M0 ${base - 1}H${WIDTH}V${height}H0Z`;
  if (design.photo) {
    return {
      sky: orbOf(design, layout, palette, dark, flat).slice(1),
      land: [...firstAlpine(drawing), { d: ground, fill: accent }],
    };
  }
  return {
    sky: [
      { d: path`M0 0H${WIDTH}V${base}H0Z`, fill: down(0, base, ...palette.sky) },
      ...orbOf(design, layout, palette, dark, flat),
      ...airOf(skyOf(design.sky).air, shape, palette, dark, ink),
    ],
    land: [
      // A day without lit windows, for example, leaves an empty path.
      ...DRAWINGS[design.motif](drawing).filter(({ d }) => d !== ""),
      {
        d: ground,
        fill: down(
          base,
          height,
          [0, mix(palette.near, palette.ground, 0.85)],
          [0.35, palette.ground],
          [1, palette.ground],
        ),
      },
    ],
  };
};
