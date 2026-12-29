import type { Stop } from "@/week-skies";

/** The card is drawn this wide, and then made larger or smaller. */
export const WIDTH = 360;

type Fade = { stops: ReadonlyArray<Stop> } & (
  | { kind: "down"; from: number; to: number }
  | { kind: "round"; x: number; y: number; radius: number }
);
/** One path of the drawing. Nothing here needs a phone, so the tests see the same picture as the app. */
export type Mark = {
  d: string;
  fill?: string | Fade;
  opacity?: number;
  stroke?: string;
  strokeWidth?: number;
};

const n = (value: number) => Math.round(value * 10) / 10;
/** An SVG path, with its numbers rounded. */
export const path = (letters: TemplateStringsArray, ...numbers: Array<number>) =>
  String.raw({ raw: letters }, ...numbers.map(n));

const channels = (color: string) => [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));
/** Part of the way from one hex colour to another. */
export const mix = (from: string, to: string, part: number) => {
  const target = channels(to);
  return `#${channels(from)
    .map((value, index) =>
      Math.round(value + ((target[index] ?? value) - value) * part)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};

export const down = (from: number, to: number, ...stops: Array<Stop>): Fade => ({
  kind: "down",
  from,
  to,
  stops,
});
export const glow = (x: number, y: number, radius: number, color: string, opacity: number): Mark => ({
  d: circle(x, y, radius),
  fill: {
    kind: "round",
    x,
    y,
    radius,
    stops: [
      [0, color, opacity],
      [0.35, color, opacity * 0.45],
      [1, color, 0],
    ],
  },
});

export const ellipse = (x: number, y: number, rx: number, ry: number) =>
  path`M${x - rx} ${y}a${rx} ${ry} 0 1 1 ${rx * 2} 0a${rx} ${ry} 0 1 1 ${-rx * 2} 0Z`;
export const circle = (x: number, y: number, radius: number) => ellipse(x, y, radius, radius);

export type Point = readonly [x: number, y: number];
/** A smooth line through the points. */
export const through = (points: ReadonlyArray<Point>) =>
  points
    .map(([x, y], index) => {
      const [px, py] = points[index - 1] ?? [x, y];
      const [ax, ay] = points[index - 2] ?? [px, py];
      const [bx, by] = points[index + 1] ?? [x, y];
      return index === 0
        ? path`M${x} ${y}`
        : path`C${px + (x - ax) / 6} ${py + (y - ay) / 6} ${x - (bx - px) / 6} ${y - (by - py) / 6} ${x} ${y}`;
    })
    .join("");
/** Closes a line down to a level. */
export const land = (points: ReadonlyArray<Point>, floor: number) =>
  `${through(points)}V${n(floor)}H${n(points[0]?.[0] ?? 0)}Z`;

/** Taken again and again, so that nothing looks copied. The same on every phone. */
export const vary = (index: number) => ((index * 37 + 11) % 17) / 16;
