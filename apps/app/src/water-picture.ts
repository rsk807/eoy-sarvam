// What the shader in water-shader.ts needs to know for one frame. It is written into the same lists every time, so that
// there is nothing to clean up while the water moves.
import {
  CAT_LIFT,
  CAT_SIZE,
  MAX_BUBBLES,
  MAX_DROPS,
  MAX_RIPPLES,
  NO_DIGIT,
  SWELL,
  digitsOf,
  strawOf,
} from "@/water-float";
import type { Water } from "@/water-float";

/** The cat is never thinner than this while it turns around, because the shader divides by it. */
const THINNEST = 0.12;

const zeros = (length: number) => {
  "worklet";
  return Array.from({ length }, () => 0);
};

const createPicture = () => {
  "worklet";
  return {
    time: 0,
    level: 0,
    tilt: 0,
    swell: SWELL,
    lift: 0,
    murk: 0,
    ripples: zeros(MAX_RIPPLES * 3),
    drops: zeros(MAX_DROPS * 4),
    bubbles: zeros(MAX_BUBBLES * 3),
    catAt: [0, 0, 0, CAT_SIZE],
    catFace: 1,
    smile: 0,
    straw: zeros(4),
    tens: [0, 0, 0, NO_DIGIT],
    ones: [0, 0, 0, NO_DIGIT],
  };
};

export type Picture = ReturnType<typeof createPicture>;

export const paint = (picture: Picture, water: Water) => {
  "worklet";
  const { cat } = water;
  picture.time = water.seconds;
  picture.level = water.level;
  picture.tilt = water.tilt;
  picture.lift = water.lift;
  picture.murk = water.murk;
  const { ripples, drops, bubbles, catAt } = picture;
  for (let i = 0; i < MAX_RIPPLES; i += 1) {
    const wave = water.ripples[i];
    ripples[i * 3] = wave?.x ?? 0;
    ripples[i * 3 + 1] = wave?.age ?? 0;
    ripples[i * 3 + 2] = wave?.power ?? 0;
  }
  for (let i = 0; i < MAX_DROPS; i += 1) {
    const drop = water.drops[i];
    drops[i * 4] = drop?.x ?? 0;
    drops[i * 4 + 1] = drop?.y ?? 0;
    drops[i * 4 + 2] = drop?.r ?? 0;
    drops[i * 4 + 3] = Math.min(1, Math.abs(drop?.vy ?? 0) / 975);
  }
  for (let i = 0; i < MAX_BUBBLES; i += 1) {
    const bubble = water.bubbles[i];
    bubbles[i * 3] = bubble?.x ?? 0;
    bubbles[i * 3 + 1] = bubble?.y ?? 0;
    bubbles[i * 3 + 2] = bubble?.r ?? 0;
  }
  catAt[0] = cat.x;
  catAt[1] = cat.y - CAT_LIFT;
  catAt[2] = cat.turn;
  picture.catFace = (cat.face < 0 ? -1 : 1) * Math.max(THINNEST, Math.abs(cat.face));
  picture.smile = cat.smile > 0 || cat.blink < 0 ? 1 : 0;
  strawOf(water, picture.straw);
  const shown = digitsOf(water.shown);
  for (let i = 0; i < 2; i += 1) {
    const digit = water.digits[i];
    const into = i === 0 ? picture.tens : picture.ones;
    into[0] = digit?.x ?? 0;
    into[1] = digit?.y ?? 0;
    into[2] = digit?.turn ?? 0;
    into[3] = shown[i] ?? NO_DIGIT;
  }
  return picture;
};

export const pictureOf = (water: Water) => {
  "worklet";
  return paint(createPicture(), water);
};
