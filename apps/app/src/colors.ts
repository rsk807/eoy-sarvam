import { useCSSVariable } from "uniwind";

/** The colours in global.css, for icons, drawings and animations that cannot take a class. */
export type ColorName =
  | "canvas"
  | "card"
  | "sand"
  | "line"
  | "line-deep"
  | "ink"
  | "ink-soft"
  | "on-ink"
  | "scene-soft"
  | "scrim"
  | "night"
  | "night-text"
  | "night-good"
  | "mind"
  | "health"
  | "strength"
  | "charisma"
  | "streak"
  | "on-streak"
  | "good"
  | "bad";

/** The hex value in the theme that is showing now. */
export const useColor = (name: ColorName) => String(useCSSVariable(`--color-${name}`));
