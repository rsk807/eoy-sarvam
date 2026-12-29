import type { Motif } from "@/week-designs";
import { WIDTH, circle, down, ellipse, glow, land, mix, path, vary } from "@/week-paths";
import type { Mark } from "@/week-paths";
import type { Palette } from "@/week-skies";

export const COLUMN = WIDTH / 7;
/** The highest a day gets in a story. */
export const TALLEST = 122;

type Day = { x: number; height: number; index: number; part: number };
export type Drawing = {
  days: Array<Day>;
  /** The day that gets the marker. */
  best?: Day | undefined;
  flat: boolean;
  dark: boolean;
  base: number;
  highest: number;
  /** The size of small things, which is less in the square picture. */
  scale: number;
  palette: Palette;
  haze: string;
  /** Of the best day, in the colour of the coin they earned most. */
  accent: string;
  /** Of poles and strings. */
  ink: string;
};

/** The low ones stand in front, or the high ones would hide them. The phone has no toSorted. */
const backToFront = (days: ReadonlyArray<Day>) => [...days].sort((one, other) => other.height - one.height);

const pennant = ({ base, scale, ink, accent }: Drawing, { x, height }: Day): Array<Mark> => {
  const top = base - height;
  const [pole, long, wide] = [30 * scale, 22 * scale, 6.5 * scale];
  return [
    { d: path`M${x} ${top + 2}V${top - pole}`, stroke: ink, strokeWidth: 2.2 * scale },
    {
      d: path`M${x} ${top - pole}l${long} ${wide}l${-long} ${wide}Z`,
      fill: accent,
      stroke: accent,
      strokeWidth: 1.5 * scale,
    },
  ];
};

/** The colour of the sky at a height, for things so far away that they almost melt into it. */
const skyAt = ({ palette, base }: Pick<Drawing, "palette" | "base">, y: number) => {
  const at = y / base;
  const next = palette.sky.findIndex(([stop]) => stop >= at);
  const [to, from] = [palette.sky[next], palette.sky[next - 1]];
  return to && from ? mix(from[1], to[1], (at - from[0]) / (to[0] - from[0])) : (to?.[1] ?? palette.near);
};
/** A far layer: some of the colour of near things over the sky, and lost in the haze at its foot. */
const hazy = (drawing: Drawing, height: number, part: number) => {
  const { base, palette, haze } = drawing;
  return down(
    base - height,
    base,
    [0, mix(skyAt(drawing, base - height), palette.near, part)],
    [1, mix(haze, palette.near, part * 0.7)],
  );
};

/** Two hazy lines of hills far away. */
const farHills = (drawing: Drawing): Array<Mark> => {
  const { base, highest, flat } = drawing;
  const high = highest * (flat ? 0.5 : 0.92);
  const hills = (heights: ReadonlyArray<number>) =>
    land(
      heights.map((height, index) => [(WIDTH / (heights.length - 1)) * index, base - high * height]),
      base,
    );
  return [
    { d: hills([0.62, 0.86, 0.7, 0.92, 1, 0.74, 0.8, 0.98, 0.84]), fill: hazy(drawing, high, 0.3) },
    { d: hills([0.6, 0.44, 0.3, 0.42, 0.58, 0.5, 0.34, 0.46, 0.66]), fill: hazy(drawing, high * 0.66, 0.5) },
  ];
};

// Alpine

const peakOf = (base: number, { x, height }: Day) => {
  const half = 22 + height * 0.3;
  return `M${x - half} ${base}L${x} ${base - height}L${x + half} ${base}Z`;
};

/** The side away from the light. */
const shadeOf = (base: number, { x, height }: Day) => {
  const at = (part: number) => base - height * part;
  return `M${x} ${at(1)}L${x + 22 + height * 0.3} ${base}H${x + 4}L${x + height * 0.1} ${at(0.42)}L${x - height * 0.05} ${at(0.62)}Z`;
};

const RIDGE = [
  [0, 57],
  [32, 84],
  [85, 37],
  [132, 99],
  [185, 47],
  [240, 92],
  [300, 37],
  [334, 85],
  [360, 67],
] as const;
const ridge = (base: number, scale: number) =>
  `M${RIDGE.map(([x, height]) => path`${x} ${base - height * scale}`).join("L")}V${base}H0Z`;

/** The first card: mountains in one colour in front of the photo. */
export const firstAlpine = ({
  days,
  best,
  flat,
  base,
  highest,
  scale,
  ink,
  accent,
}: Drawing): Array<Mark> => [
  ...(flat ? [] : [{ d: ridge(base, highest / TALLEST), fill: accent, opacity: 0.45 }]),
  ...(best
    ? [
        {
          d: path`M${best.x} ${base - best.height + 2}v${-32 * scale}l${20 * scale} ${8 * scale}l${-20 * scale} ${8 * scale}`,
          stroke: ink,
          strokeWidth: 2.5 * scale,
          fill: ink,
        },
      ]
    : []),
  ...backToFront(days).flatMap((day) => [
    { d: peakOf(base, day), fill: accent },
    ...(flat ? [] : [{ d: shadeOf(base, day), fill: "#000000", opacity: 0.2 }]),
  ]),
];

const snowOf = (base: number, { x, height }: Day) => {
  const top = base - height;
  const deep = height * 0.3;
  const half = deep * (0.3 + 22 / height);
  return path`M${x} ${top}L${x + half} ${top + deep}L${x + half * 0.45} ${top + deep * 0.72}L${x + half * 0.1} ${top + deep * 1.12}L${x - half * 0.4} ${top + deep * 0.74}L${x - half} ${top + deep}Z`;
};

const alpine = (drawing: Drawing): Array<Mark> => {
  const { days, best, flat, base, highest, palette, dark } = drawing;
  const near = palette.near;
  const far = flat ? 0.3 : highest / TALLEST;
  return [
    ...farHills(drawing).slice(0, 1),
    { d: ridge(base, far), fill: hazy(drawing, 99 * far, 0.55) },
    ...(best ? pennant(drawing, best) : []),
    ...backToFront(days).flatMap((day) => [
      {
        d: peakOf(base, day),
        fill: down(
          base - Math.max(day.height, 30),
          base,
          [0, mix(near, palette.light, dark ? 0.12 : 0.18)],
          [1, mix(near, palette.ground, 0.45)],
        ),
      },
      ...(day.height > 26
        ? [{ d: snowOf(base, day), fill: palette.light, opacity: dark ? 0.75 : 0.95 }]
        : []),
      ...(flat ? [] : [{ d: shadeOf(base, day), fill: palette.ground, opacity: 0.38 }]),
    ]),
  ];
};

// Ocean

const boat = ({ base, scale, ink, accent, palette }: Drawing, { x, height }: Day): Array<Mark> => {
  const at = base - height + 1;
  const s = scale;
  return [
    { d: path`M${x + s} ${at - 6 * s}V${at - 32 * s}`, stroke: ink, strokeWidth: 1.6 * s },
    {
      d: path`M${x + 2.5 * s} ${at - 32 * s}Q${x + 17 * s} ${at - 20 * s} ${x + 16 * s} ${at - 9 * s}H${x + 2.5 * s}Z`,
      fill: accent,
    },
    {
      d: path`M${x - 0.5 * s} ${at - 28 * s}Q${x - 10 * s} ${at - 17 * s} ${x - 11 * s} ${at - 9 * s}H${x - 0.5 * s}Z`,
      fill: palette.light,
    },
    {
      d: path`M${x - 14 * s} ${at - 7 * s}H${x + 18 * s}Q${x + 14 * s} ${at + s} ${x + 7 * s} ${at + s}H${x - 7 * s}Q${x - 12 * s} ${at} ${x - 14 * s} ${at - 7 * s}Z`,
      fill: ink,
    },
  ];
};

/** One wave, with a lip that curls over. */
const wave = (base: number, { x, height }: Day) => {
  const top = base - height;
  const wide = 38 + height * 0.3;
  const curl = 17 * Math.min(1, height / 44);
  const at = (part: number) => top + height * part;
  return {
    whole: path`M${x - wide} ${base}C${x - wide * 0.5} ${base} ${x - wide * 0.42} ${top} ${x} ${top}C${x + curl * 0.6} ${top} ${x + curl * 1.15} ${at(0.1)} ${x + curl} ${at(0.28)}C${x + curl * 0.7} ${at(0.18)} ${x + curl * 0.1} ${at(0.24)} ${x + curl * 0.25} ${at(0.46)}C${x + curl * 0.5} ${at(0.84)} ${x + wide * 0.6} ${base} ${x + wide} ${base}Z`,
    foam: path`M${x - wide * 0.4} ${at(0.42)}C${x - wide * 0.3} ${at(0.12)} ${x - wide * 0.18} ${top} ${x} ${top}C${x + curl * 0.6} ${top} ${x + curl * 1.15} ${at(0.1)} ${x + curl} ${at(0.28)}C${x + curl * 0.7} ${at(0.16)} ${x + curl * 0.2} ${at(0.1)} ${x - curl * 0.35} ${at(0.13)}C${x - wide * 0.2} ${at(0.15)} ${x - wide * 0.3} ${at(0.28)} ${x - wide * 0.4} ${at(0.42)}Z`,
    /** Two lines that follow its back. */
    lines: [0.3, 0.52]
      .map(
        (part) =>
          path`M${x - wide * (0.62 - part * 0.2)} ${at(0.98)}C${x - wide * (0.36 - part * 0.2)} ${at(0.9)} ${x - wide * 0.3 + part * 14} ${at(part + 0.06)} ${x + curl * (part * 0.5 - 0.1)} ${at(part)}`,
      )
      .join(""),
  };
};

const ocean = (drawing: Drawing): Array<Mark> => {
  const { days, best, flat, base, highest, palette, dark, scale } = drawing;
  const { near, ground, light } = palette;
  const sea = highest * (flat ? 0.3 : 0.36);
  const swell = (height: number, shift: number) =>
    land(
      Array.from({ length: 10 }, (_, index) => [
        COLUMN * (index - 1 + shift),
        base - (index % 2 ? height : height * 0.3),
      ]),
      base,
    );
  return [
    { d: path`M0 ${base - sea}H${WIDTH}V${base}H0Z`, fill: hazy(drawing, sea, 0.6) },
    {
      d: [0, 1, 2, 3, 4, 5]
        .map(
          (line) =>
            path`M${214 + vary(line) * 60} ${base - sea + 4 + line * sea * 0.13}h${26 + vary(line + 3) * 44}`,
        )
        .join(""),
      stroke: light,
      strokeWidth: 1.4,
      opacity: 0.55,
    },
    ...(best ? boat(drawing, best) : []),
    ...backToFront(days).flatMap((day) => {
      const { whole, foam, lines } = wave(base, day);
      const top = base - Math.max(day.height, 26);
      return [
        {
          d: whole,
          fill: down(
            top,
            base,
            [0, mix(near, light, dark ? 0.2 : 0.3)],
            [0.5, near],
            [1, mix(near, ground, 0.7)],
          ),
        },
        ...(day.height > 16
          ? [{ d: lines, stroke: light, strokeWidth: 1.2 * Math.max(scale, 0.7), opacity: 0.3 }]
          : []),
        { d: foam, fill: light, opacity: dark ? 0.85 : 0.96 },
      ];
    }),
    { d: swell(flat ? 5 : 9, 0.2), fill: mix(near, ground, 0.62) },
    { d: swell(flat ? 3 : 5, 0.75), fill: mix(near, ground, 0.85) },
  ];
};

// City

/** From the left bottom corner to the right one, over a roof that is different on each day. */
const buildingOf = (base: number, { x, height, index }: Day, scale: number) => {
  const half = 18 + vary(index) * 4;
  const top = base - height;
  const roof = Math.min(height * 0.35, 16 * scale);
  const [left, right] = [x - half, x + half];
  const wall = top + roof;
  const roofs = [
    path`L${left} ${wall}H${x - half * 0.6}V${top + roof * 0.4}H${x + half * 0.6}V${wall}H${right}`,
    path`L${left} ${wall}L${x} ${top}L${right} ${wall}`,
    path`L${left} ${wall}H${x - half * 0.55}V${top + roof * 0.55}H${x - half * 0.22}V${top}H${x + half * 0.22}V${top + roof * 0.55}H${x + half * 0.55}V${wall}H${right}`,
    path`L${left} ${wall}C${left} ${top} ${right} ${top} ${right} ${wall}`,
    path`L${left} ${wall}L${right} ${top}`,
    path`L${left} ${top + roof * 0.5}H${x + half * 0.2}V${wall}H${right}`,
  ];
  return {
    half,
    wall: top + roof,
    d: path`M${left} ${base}` + (roofs[index % roofs.length] ?? "") + path`V${base}Z`,
  };
};

const city = (drawing: Drawing): Array<Mark> => {
  const { days, best, flat, base, highest, palette, dark, scale, accent, ink } = drawing;
  const { near, ground, lamp } = palette;
  const skyline = (seed: number, count: number, low: number, high: number) =>
    path`M0 ${base}` +
    Array.from(
      { length: count },
      (_, index) =>
        path`V${base - highest * (flat ? 0.4 : 1) * (low + (high - low) * vary(index * 3 + seed))}H${(WIDTH / count) * (index + 1)}`,
    ).join("") +
    path`V${base}Z`;
  const step = 9 * Math.max(scale, 0.75);
  const [lit, unlit]: [Array<string>, Array<string>] = [[], []];
  const buildings = days.map((day) => {
    const { half, wall, d } = buildingOf(base, day, scale);
    const rows = Math.max(0, Math.floor((base - wall - 3) / step));
    for (let spot = 0; spot < rows * 4; spot += 1) {
      const window = path`M${day.x - half * 0.72 + (spot % 4) * half * 0.39} ${wall + 4 + Math.floor(spot / 4) * step}h${half * 0.24}v${step * 0.5}h${-half * 0.24}Z`;
      (day.part > 0 && vary(spot * 5 + day.index * 3) <= 0.15 + day.part * 0.6 ? lit : unlit).push(window);
    }
    return { day, half, wall, d };
  });
  const top = best && base - best.height;
  return [
    { d: skyline(2, 17, 0.45, 0.95), fill: hazy(drawing, highest * 0.9, 0.24) },
    { d: skyline(5, 23, 0.2, 0.6), fill: hazy(drawing, highest * 0.6, 0.48) },
    ...(best && top !== undefined
      ? [
          {
            d: path`M${best.x} ${top + 6 * scale}V${top - 22 * scale}`,
            stroke: ink,
            strokeWidth: 2 * scale,
          },
          glow(best.x, top - 24 * scale, 20 * scale, accent, 0.75),
          {
            d: circle(best.x, top - 24 * scale, 5 * scale),
            fill: accent,
            stroke: palette.light,
            strokeWidth: 1.4 * scale,
          },
        ]
      : []),
    ...buildings.flatMap(({ day, half, wall, d }) => [
      {
        d,
        fill: down(
          base - Math.max(day.height, 30),
          base,
          [0, mix(near, ground, vary(day.index + 2) * 0.35)],
          [1, mix(near, ground, 0.75)],
        ),
      },
      {
        d: path`M${day.x + half * 0.86} ${base}V${wall + 1}H${day.x + half}V${base}Z`,
        fill: palette.light,
        opacity: dark ? 0.16 : 0.3,
      },
    ]),
    { d: unlit.join(""), fill: ground, opacity: 0.35 },
    { d: lit.join(""), fill: lamp },
  ];
};

// Terraces

/** A round hill, or one of the steps on it. */
const mound = (base: number, { x, height }: Day, part: number) => {
  const [wide, top] = [(36 + height * 0.42) * part ** 0.8, base - height * part];
  const middle = x - (1 - part) * 7;
  return path`M${middle - wide} ${base}C${middle - wide * 0.52} ${base} ${middle - wide * 0.5} ${top} ${middle} ${top}C${middle + wide * 0.5} ${top} ${middle + wide * 0.52} ${base} ${middle + wide} ${base}`;
};

const terraces = (drawing: Drawing): Array<Mark> => {
  const { days, best, base, palette, dark, scale, accent, ink } = drawing;
  const { near, ground, light } = palette;
  const at = best && base - best.height;
  return [
    ...farHills(drawing),
    ...(best && at !== undefined
      ? [
          { d: path`M${best.x} ${at + 1}V${at - 12 * scale}`, stroke: ink, strokeWidth: 2.4 * scale },
          {
            d: [
              [0, -21, 9.5],
              [-7.5, -14, 7],
              [7.5, -14, 7],
            ]
              .map(([x = 0, y = 0, radius = 0]) => circle(best.x + x * scale, at + y * scale, radius * scale))
              .join(""),
            fill: accent,
          },
        ]
      : []),
    ...backToFront(days).flatMap((day) => {
      const steps = Math.max(2, Math.min(6, Math.round(day.height / (17 * scale))));
      return Array.from({ length: steps }, (_, step) => {
        const part = 1 - step / steps;
        return {
          d: mound(base, day, part),
          fill: mix(mix(near, light, dark ? 0.16 : 0.3), ground, (step / steps) * 0.85),
          stroke: mix(near, light, dark ? 0.5 : 0.75),
          strokeWidth: (step === 0 ? 1.8 : 1.1) * Math.max(scale, 0.7),
        };
      });
    }),
  ];
};

// Dunes

const dune = (base: number, { x, height }: Day) => {
  const top = base - height;
  const half = 44 + height * 0.62;
  /** The outline from the crest down to the right, long and hollow like blown sand. */
  const right = path`C${x + half * 0.16} ${top + height * 0.04} ${x + half * 0.34} ${base - height * 0.2} ${x + half} ${base}`;
  return {
    whole: `${path`M${x - half * 1.2} ${base}C${x - half * 0.7} ${base - height * 0.04} ${x - half * 0.34} ${top + height * 0.02} ${x} ${top}`}${right}Z`,
    /** The steep side, behind a crest that winds down to the ground. */
    lee: `${path`M${x} ${top}`}${right}${path`H${x + half * 0.1}C${x + half * 0.42} ${base - height * 0.16} ${x - half * 0.16} ${base - height * 0.42} ${x} ${top}Z`}`,
    /** What the wind draws in the sand. */
    ripples: [0.45, 0.6, 0.75, 0.9]
      .map(
        (part) =>
          path`M${x - half * part * 0.7} ${top + height * (part + 0.05)}Q${x - half * part * 0.42} ${top + height * (part - 0.05)} ${x - half * part * 0.12} ${top + height * (part + 0.02)}`,
      )
      .join(""),
  };
};

const dunes = (drawing: Drawing): Array<Mark> => {
  const { days, best, base, palette, dark } = drawing;
  const { near, ground, light } = palette;
  const [bright, deep] = [mix(near, light, dark ? 0.28 : 0.5), mix(near, ground, 0.55)];
  return [
    ...farHills(drawing).slice(0, 1),
    ...(best ? pennant(drawing, { ...best, x: best.x + 2 }) : []),
    ...backToFront(days).flatMap((day) => {
      const { whole, lee, ripples } = dune(base, day);
      const top = base - Math.max(day.height, 26);
      return [
        { d: whole, fill: down(top, base, [0, bright], [1, mix(near, ground, 0.12)]) },
        { d: lee, fill: down(top, base, [0, mix(near, ground, 0.22)], [1, deep]) },
        ...(day.height > 24 ? [{ d: ripples, stroke: deep, strokeWidth: 0.9, opacity: 0.35 }] : []),
      ];
    }),
    {
      d: land(
        [
          [0, base - 3],
          [70, base - 7],
          [150, base - 2],
          [240, base - 6],
          [310, base - 2],
          [360, base - 5],
        ],
        base,
      ),
      fill: deep,
    },
  ];
};

// Forest

/** A pine with branches that hang a little, or only its right half for the shade. */
const pine = (x: number, base: number, height: number, sides: "both" | "right" = "both") => {
  const layers = Math.max(2, Math.min(7, Math.round(height / 15)));
  const [half, trunk] = [5 + height * 0.16, height * 0.08];
  const step = (height - trunk) / layers;
  const top = base - height;
  const side = (way: 1 | -1) =>
    Array.from({ length: layers }, (_, layer) => {
      const out = (half * (layer + 1.2)) / (layers + 0.2);
      const y = top + step * (layer + 1);
      return {
        down: path`Q${x + way * out * 0.42} ${y - step * 0.35} ${x + way * out} ${y + step * 0.12}Q${x + way * out * 0.6} ${y + step * 0.06} ${x + way * out * 0.36} ${y - step * 0.06}`,
        up: [out, y] as const,
      };
    });
  const right = side(1)
    .map((layer) => layer.down)
    .join("");
  const left = [...side(-1)]
    .reverse()
    .map(({ up: [out, y] }, index, all) => {
      const next = all[index + 1]?.up;
      const inner = next ? [x - next[0] * 0.36, next[1] - step * 0.06] : [x, top];
      return path`L${x - out * 0.36} ${y - step * 0.06}Q${x - out * 0.6} ${y + step * 0.06} ${x - out} ${y + step * 0.12}Q${x - out * 0.42} ${y - step * 0.35} ${inner[0] ?? x} ${inner[1] ?? top}`;
    })
    .join("");
  const foot = path`L${x + 1 + height * 0.015} ${base - trunk}V${base}`;
  return sides === "right"
    ? `${path`M${x} ${top}`}${right}${foot}${path`H${x}Z`}`
    : `${path`M${x} ${top}`}${right}${foot}${path`H${x - 1 - height * 0.015}V${base - trunk}`}${left}Z`;
};

const star = (x: number, y: number, radius: number) =>
  `M${Array.from({ length: 10 }, (_, point) => {
    const [angle, far] = [(Math.PI * point) / 5 - Math.PI / 2, point % 2 ? radius * 0.46 : radius];
    return path`${x + Math.cos(angle) * far} ${y + Math.sin(angle) * far}`;
  }).join("L")}Z`;

const forest = (drawing: Drawing): Array<Mark> => {
  const { days, best, flat, base, highest, palette, dark, scale, accent } = drawing;
  const { near, ground, light } = palette;
  const line = (count: number, high: number, seed: number) =>
    Array.from({ length: count }, (_, index) =>
      pine(
        (WIDTH / (count - 1)) * index,
        base,
        highest * (flat ? 0.5 : 1) * high * (0.65 + 0.35 * vary(index * 2 + seed)),
      ),
    ).join("");
  const top = best && base - best.height;
  return [
    ...farHills(drawing).slice(0, 1),
    { d: line(19, 0.52, 1), fill: hazy(drawing, highest * 0.5, 0.5) },
    {
      d: days
        .map(({ x, height, index }) => pine(x + (index % 2 ? 17 : -17), base, 6 + height * 0.5))
        .join(""),
      fill: hazy(drawing, highest * 0.55, 0.78),
    },
    ...(best && top !== undefined ? [glow(best.x, top - 7 * scale, 26 * scale, accent, 0.55)] : []),
    ...backToFront(days).flatMap((day) => [
      {
        d: pine(day.x, base, day.height),
        fill: down(
          base - Math.max(day.height, 40),
          base,
          [0, mix(near, light, dark ? 0.16 : 0.08)],
          [1, mix(near, ground, 0.8)],
        ),
      },
      { d: pine(day.x, base, day.height, "right"), fill: ground, opacity: 0.32 },
    ]),
    ...(best && top !== undefined ? [{ d: star(best.x, top - 7 * scale, 10 * scale), fill: accent }] : []),
    {
      d: land(
        [
          [0, base - 5],
          [60, base - 2],
          [130, base - 6],
          [210, base - 2],
          [290, base - 6],
          [360, base - 3],
        ],
        base,
      ),
      fill: mix(near, ground, 0.85),
    },
  ];
};

// Kites by day, and lanterns at night

const string = (x: number, from: number, base: number, bend: number) =>
  path`M${x} ${from}C${x + bend} ${from + (base - from) * 0.4} ${x - bend} ${from + (base - from) * 0.75} ${x + bend * 0.4} ${base}`;

const kite = (x: number, y: number, size: number, color: string, { palette, ink }: Drawing): Array<Mark> => {
  const [wide, up, low] = [size * 0.72, size * 0.8, size * 1.15];
  return [
    { d: path`M${x} ${y - up}L${x + wide} ${y}L${x} ${y + low}L${x - wide} ${y}Z`, fill: color },
    {
      d: path`M${x} ${y - up}L${x + wide} ${y}L${x} ${y}ZM${x} ${y}L${x - wide} ${y}L${x} ${y + low}Z`,
      fill: palette.light,
      opacity: 0.38,
    },
    {
      d: path`M${x} ${y - up}V${y + low}M${x - wide} ${y}H${x + wide}`,
      stroke: ink,
      strokeWidth: 0.8,
      opacity: 0.5,
    },
    {
      d: [0.45, 0.95]
        .map((at) => {
          const [bx, by, s] = [x + (at < 0.5 ? 2 : -1) * size * 0.1, y + low + size * at, size * 0.2];
          return path`M${bx} ${by}l${-s} ${-s * 0.7}v${s * 1.4}ZM${bx} ${by}l${s} ${-s * 0.7}v${s * 1.4}Z`;
        })
        .join(""),
      fill: color,
    },
  ];
};

const lantern = (x: number, y: number, size: number, color: string, { palette }: Drawing): Array<Mark> => [
  glow(x, y + size * 0.3, size * 2.6, color, 0.42),
  {
    d: path`M${x - size * 0.5} ${y + size}C${x - size * 0.6} ${y + size * 0.5} ${x - size} ${y} ${x - size * 0.72} ${y - size * 0.72}Q${x} ${y - size * 1.25} ${x + size * 0.72} ${y - size * 0.72}C${x + size} ${y} ${x + size * 0.6} ${y + size * 0.5} ${x + size * 0.5} ${y + size}Z`,
    fill: down(
      y - size,
      y + size,
      [0, mix(color, palette.near, 0.45)],
      [0.55, color],
      [1, mix(color, "#FFFFFF", 0.6)],
    ),
  },
  { d: ellipse(x, y + size, size * 0.5, size * 0.14), fill: mix(color, "#FFFFFF", 0.75) },
];

const kites = (drawing: Drawing): Array<Mark> => {
  const { days, best, flat, base, highest, palette, dark, scale, accent, ink } = drawing;
  const { near, ground, lamp } = palette;
  const size = flat ? 8 : (dark ? 13 : 15) * scale;
  const roofs = days.map(({ x, index }) => {
    const [half, high] = [13 + vary(index) * 7, (8 + vary(index + 4) * 8) * scale];
    return path`M${x - half} ${base}v${-high}l${half} ${-high * 0.6}l${half} ${high * 0.6}V${base}Z`;
  });
  /** Over the roofs even on a day without coins. */
  const lowest = size * 1.9 + (flat ? 6 : 17) * scale;
  const middle = ({ part }: Day) => base - lowest - (flat ? 12 : highest - size * 0.8 - lowest) * part;
  return [
    ...farHills(drawing),
    {
      d: days.map((day) => string(day.x, middle(day) + size, base, day.index % 2 ? 6 : -6)).join(""),
      stroke: ink,
      strokeWidth: 1,
      opacity: dark ? 0.35 : 0.45,
    },
    ...(flat ? [] : [{ d: roofs.join(""), fill: mix(near, ground, 0.55) }]),
    ...days.flatMap((day) => {
      const isBest = day === best;
      const large = size * (isBest ? 1.2 : 1);
      return dark
        ? lantern(day.x, middle(day), large, isBest ? accent : lamp, drawing)
        : kite(
            day.x,
            middle(day),
            large,
            isBest ? accent : day.index % 2 ? near : mix(near, ground, 0.5),
            drawing,
          );
    }),
  ];
};

// Cairns

/** Rounder than a box and fuller than an ellipse. */
const pebble = (x: number, y: number, half: number, high: number, tilt: number) => {
  const [up, wide] = [high / 2, half * 0.42];
  return path`M${x - half} ${y + tilt}C${x - half} ${y - up * 0.75} ${x - wide * 1.4} ${y - up} ${x - wide * 0.2} ${y - up}C${x + wide * 1.5} ${y - up} ${x + half} ${y - up * 0.8} ${x + half} ${y - tilt}C${x + half} ${y + up * 0.85} ${x + wide * 1.4} ${y + up} ${x} ${y + up}C${x - wide * 1.5} ${y + up} ${x - half} ${y + up * 0.8} ${x - half} ${y + tilt}Z`;
};
/** The lower part of it, away from the light. */
const underside = (x: number, y: number, half: number, high: number, tilt: number) => {
  const [up, wide] = [high / 2, half * 0.42];
  return path`M${x + half} ${y - tilt}C${x + half} ${y + up * 0.85} ${x + wide * 1.4} ${y + up} ${x} ${y + up}C${x - wide * 1.5} ${y + up} ${x - half} ${y + up * 0.8} ${x - half} ${y + tilt}C${x - half * 0.7} ${y + up * 0.62} ${x + half * 0.62} ${y + up * 0.66} ${x + half} ${y - tilt}Z`;
};

const cairns = (drawing: Drawing): Array<Mark> => {
  const { days, best, flat, base, highest, palette, haze, dark, scale, accent } = drawing;
  const { near, ground, light } = palette;
  const lake = highest * (flat ? 0.2 : 0.3);
  const stones = days.flatMap((day) => {
    const count = Math.max(day.height > 14 ? 2 : 1, Math.round(day.height / (17 * Math.max(scale, 0.65))));
    const high = day.height / count;
    const size = Math.min(1, 0.6 + day.height / 90);
    return Array.from({ length: count }, (_, at) => {
      const turn = vary(at * 5 + day.index * 3);
      return {
        x: day.x + (at === 0 ? 0 : (turn - 0.5) * 5),
        y: base - high * (at + 0.5),
        half: (23 - (at / Math.max(count, 5)) * 14) * (0.84 + turn * 0.2) * size,
        high: high + 0.8,
        tilt: (turn - 0.5) * 2.4 * scale,
        tone: (at + day.index) % 3,
        isCap: day === best && at === count - 1,
      };
    });
  });
  const shapesOf = (some: typeof stones) =>
    some.map(({ x, y, half, high, tilt }) => pebble(x, y, half, high, tilt)).join("");
  const tones = [mix(near, light, dark ? 0.2 : 0.28), near, mix(near, ground, 0.4)];
  const cap = stones.filter(({ isCap }) => isCap);
  return [
    ...farHills(drawing),
    {
      d: path`M0 ${base - lake}H${WIDTH}V${base}H0Z`,
      fill: down(base - lake, base, [0, mix(haze, light, 0.35)], [1, mix(haze, near, 0.45)]),
    },
    ...cap.map(({ x, y }) => glow(x, y, 30 * scale, accent, 0.5)),
    ...tones.map((fill, tone) => ({
      d: shapesOf(stones.filter((stone) => !stone.isCap && stone.tone === tone)),
      fill,
    })),
    ...cap.map((stone) => ({ d: shapesOf([stone]), fill: accent })),
    {
      d: stones.map(({ x, y, half, high, tilt }) => underside(x, y, half, high, tilt)).join(""),
      fill: ground,
      opacity: 0.32,
    },
    {
      d: land(
        [
          [0, base - 4],
          [90, base - 2],
          [180, base - 5],
          [270, base - 2],
          [360, base - 4],
        ],
        base,
      ),
      fill: mix(near, ground, 0.8),
    },
  ];
};

export const DRAWINGS = { alpine, ocean, city, terraces, dunes, forest, kites, cairns } satisfies Record<
  Motif,
  (drawing: Drawing) => Array<Mark>
>;
