// How the water, the cat and the number of glasses move. Everything is in units of a picture that is 360 wide, with y
// going down. The picture is the whole screen, or the small card on Home. The shader in water-shader.ts draws the same
// surface, so a change to `surfaceAt` belongs in both files.

export const WIDTH = 360;
/** Where the tens, the ones and the cat float. With less than ten glasses there are no tens. */
const SPOTS = { few: { tens: 66, ones: 121, cat: 241 }, many: { tens: 66, ones: 180, cat: 292 } };
/** Stands for a digit that is not there. */
export const NO_DIGIT = -1;
export const CAT_SIZE = 116;
/** How far the middle of the picture is above the water line of the ring. */
export const CAT_LIFT = 37;
export const SWELL = 3.4;
/** How far from the middle of the picture a finger still gets hold of the cat. */
const GRAB_REACH = CAT_SIZE * 0.58;
/** A little less than half of the cat goes past the side of the screen, and it stays clear of the back gesture there. */
export const CAT_MARGIN = 44;
/** The highest the water line of the ring gets, so that the ears stay on the screen. */
export const TOP_SAFE = 104;
/** What stays free under a cat that is held under water. */
const FLOOR_ROOM = 64;
const DEEPEST = 260;

/** Below this speed the cat is let go, and above it is thrown. In units a second, as all speeds here. */
const THROW_SPEED = 420;
const MAX_THROW_VX = 900;
const MAX_THROW_VY = 820;
const GRAVITY = 900;
/** Out of the water by this much, it falls instead of floating. */
const LIFT_OFF = 14;
const SKIPS = 2;
const DOUBLE_TAP_SECONDS = 0.35;

/** Under water by this much, it runs out of patience and air. */
const DUNK_DEPTH = 40;
/** Deep enough to need the straw. */
const STRAW_DEPTH = 80;
const STRAW_SECONDS = 1.1;
const STRAW_ABOVE = 20;
const ESCAPE_SECONDS = 4.5;
/** Held under for less than this, it pops up like a cork. After that it has to swim. */
const CORK_SECONDS = 0.8;
const CORK_SPEED = 440;
const SWIM_UP_SPEED = 190;
/** Bubbles of the cat leave this much room for those that rise anyway. */
const SPARE_BUBBLES = 3;

// The shader has room for this many.
export const MAX_RIPPLES = 6;
export const MAX_DROPS = 12;
export const MAX_BUBBLES = 10;

const RIPPLE_SECONDS = 3.2;
const SMILE_SECONDS = 1.4;
/** Far enough under water for the shader to leave a digit out. */
const HIDDEN_BELOW = 300;

type Drop = { x: number; y: number; r: number; vx: number; vy: number; pull: number; big: boolean };
type Goal = { glasses: number; filled: number };
/** One way to look at the water. It glides from one to another, which is how the card on Home grows into the screen. */
export type Place = {
  /** The size of the picture. */
  height: number;
  /** Where the water stands with nothing and with everything drunk. */
  empty: number;
  full: number;
  /** Where the cat floats. Without it there is room for the number, and the cat floats beside that. */
  catAt: number | undefined;
  /** How far down the picture of the desert starts. */
  lift: number;
  /** How deep the light gets. */
  murk: number;
};

export type Cat = {
  /** `held` by a finger, `thrown` through the air, or `swimming` back to where it floats. */
  mode: "floating" | "held" | "thrown" | "swimming";
  x: number;
  /** Where it drifts back to. */
  home: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  smile: number;
  blink: number;
  /** 1 as it is drawn, and -1 when it swims the other way. In between while it turns around. */
  face: number;
  /** Where the finger wants it, and where that was one step ago. */
  toX: number;
  toY: number;
  wasX: number;
  wasY: number;
  /** From the finger to the cat, so that it does not jump into the finger. */
  gripX: number;
  gripY: number;
  /** How fast the finger goes, without the jitter of a finger that lifts off. */
  pullX: number;
  pullY: number;
  /** How long it has been held under water. */
  under: number;
  /** How far the straw is out, from 0 to 1. It only takes the straw every other time. */
  straw: number;
  hasStraw: boolean;
  /** How fast it comes up. */
  rise: number;
  skips: number;
  stroke: number;
  /** When and where it last made a wave, and when it last breathed out. */
  wakeAt: number;
  wakeX: number;
  breathAt: number;
  tappedAt: number;
  /** How far off it still may be after the screen closed around it. */
  settle: number;
};

export type Water = {
  place: Place;
  seconds: number;
  level: number;
  levelSpeed: number;
  shown: number;
  now: Goal;
  /** What to rise to once the falling drop has landed. */
  next: Goal;
  /** How far the water on the right is below that on the left, because the phone is held at an angle. */
  tilt: number;
  tiltTo: number;
  lift: number;
  murk: number;
  cat: Cat;
  /** `sunk` is 1 while the number is hidden under water. */
  digits: Array<{ x: number; sunk: number; y: number; vy: number; turn: number; spin: number }>;
  ripples: Array<{ x: number; age: number; power: number }>;
  drops: Array<Drop>;
  bubbles: Array<{ x: number; y: number; r: number; phase: number }>;
  nextBubble: number;
};

const clamp = (value: number, low: number, high: number) => {
  "worklet";
  return Math.min(high, Math.max(low, value));
};

/** The height of the picture of the desert. */
export const SKY = 800;
const SCREEN_MURK = 170;

/** A whole screen. It leaves room for the title and the button. */
export const screenPlace = (height: number): Place => {
  const empty = height - 196;
  return {
    height,
    empty,
    full: Math.min(empty, Math.max(290, height * 0.38)),
    catAt: undefined,
    lift: 0,
    murk: SCREEN_MURK,
  };
};

/** The card on Home, for its size in points. The water has to be clear or dark enough to read text on. */
export const cardPlace = (size: { width: number; height: number }, dark: boolean): Place => {
  const unit = size.width / WIDTH;
  const height = size.height / unit;
  return {
    height,
    empty: 65 / unit,
    full: 45 / unit,
    catAt: 46 / unit,
    lift: (SKY - height) / 2,
    murk: dark ? 55 : 420,
  };
};

/** Where the water stands when this part of the goal is reached. */
export const levelFor = (filled: number, { empty, full }: Place) => {
  "worklet";
  return empty + (full - empty) * clamp(filled, 0, 1);
};

/** The tens and the ones. There is no room for more. */
export const digitsOf = (glasses: number) => {
  "worklet";
  const count = clamp(Math.round(glasses), 0, 99);
  return [count < 10 ? NO_DIGIT : Math.floor(count / 10), count % 10] as const;
};

const spotsFor = (glasses: number) => {
  "worklet";
  return digitsOf(glasses)[0] === NO_DIGIT ? SPOTS.few : SPOTS.many;
};

export const createWater = (goal: Goal, place: Place): Water => {
  "worklet";
  const level = levelFor(goal.filled, place);
  const spots = spotsFor(goal.glasses);
  const catAt = place.catAt ?? spots.cat;
  const sunk = place.catAt === undefined ? 0 : 1;
  return {
    place,
    seconds: 0,
    level,
    levelSpeed: 0,
    shown: goal.glasses,
    now: goal,
    next: goal,
    tilt: 0,
    tiltTo: 0,
    lift: place.lift,
    murk: place.murk,
    cat: {
      mode: "floating",
      x: catAt,
      home: catAt,
      y: level,
      vx: 0,
      vy: 0,
      turn: 0,
      spin: 0,
      smile: 0,
      blink: 2,
      face: 1,
      toX: catAt,
      toY: level,
      wasX: catAt,
      wasY: level,
      gripX: 0,
      gripY: 0,
      pullX: 0,
      pullY: 0,
      under: 0,
      straw: 0,
      hasStraw: false,
      rise: CORK_SPEED,
      skips: 0,
      stroke: 0,
      wakeAt: 0,
      wakeX: catAt,
      breathAt: 0,
      tappedAt: -1,
      settle: 0,
    },
    digits: [spots.tens, spots.ones].map((x) => ({
      x,
      sunk,
      y: level + sunk * HIDDEN_BELOW,
      vy: 0,
      turn: 0,
      spin: 0,
    })),
    ripples: [],
    drops: [],
    bubbles: [],
    nextBubble: 0,
  };
};

export const surfaceAt = (water: Water, x: number) => {
  "worklet";
  const t = water.seconds;
  let y =
    water.level +
    water.tilt * (x / WIDTH - 0.5) +
    SWELL *
      (Math.sin(x * 0.021 + t * 1.5) +
        0.6 * Math.sin(x * 0.043 - t * 1.1) +
        0.3 * Math.sin(x * 0.09 + t * 2.3));
  for (const { x: from, age, power } of water.ripples) {
    const away = Math.abs(x - from);
    const front = away - 170 * age;
    y +=
      power *
      (Math.exp(-2.4 * age - (away * away) / 900) * Math.cos(9 * age) +
        0.45 *
          Math.min(1, 6 * age) *
          Math.exp(-1.3 * age - (front / (26 + 60 * age)) ** 2) *
          Math.cos(front * 0.085));
  }
  return y;
};

const slopeAt = (water: Water, x: number, reach: number) => {
  "worklet";
  return (surfaceAt(water, x + reach) - surfaceAt(water, x - reach)) / (2 * reach);
};

const addDrop = (water: Water, drop: Drop) => {
  "worklet";
  if (water.drops.length < MAX_DROPS) {
    water.drops.push(drop);
  }
};

const addBubble = (water: Water, x: number, y: number, r: number) => {
  "worklet";
  if (water.bubbles.length < MAX_BUBBLES) {
    water.bubbles.push({ x, y, r, phase: Math.random() * 6 });
  }
};

/** A wave that starts here and runs to both sides. */
export const ripple = (water: Water, x: number, power: number) => {
  "worklet";
  if (water.ripples.length >= MAX_RIPPLES) {
    water.ripples.shift();
  }
  water.ripples.push({ x, age: 0, power });
};

const splash = (water: Water, x: number, power: number) => {
  "worklet";
  const y = surfaceAt(water, x);
  ripple(water, x, 16 * power);
  for (let i = 0; i < 6; i += 1) {
    const side = (i / 5) * 2 - 1;
    addDrop(water, {
      x: x + side * 7,
      y: y - 5,
      r: 1.6 + Math.random() * 2.6,
      vx: side * (45 + Math.random() * 70) * power,
      vy: -(190 + Math.random() * 170 - Math.abs(side) * 60),
      pull: 900,
      big: false,
    });
  }
  for (let i = 0; i < 4; i += 1) {
    addBubble(water, x + (Math.random() - 0.5) * 34, y + 18 + Math.random() * 50, 1.4 + Math.random() * 2.6);
  }
};

/** Takes out what `stays` turns down, without a new list for every frame. */
const keep = <Item>(items: Array<Item>, stays: (item: Item) => boolean) => {
  "worklet";
  let kept = 0;
  for (const item of items) {
    if (stays(item)) {
      items[kept] = item;
      kept += 1;
    }
  }
  items.length = kept;
};

/** One drop from the top of the screen, just beside the cat. */
export const pour = (water: Water) => {
  "worklet";
  const side = Math.random() < 0.5 ? -1 : 1;
  const x = clamp(water.cat.home + side * 60, 30, WIDTH - 30);
  // The small drops of the last splash make room for it.
  keep(water.drops, ({ big }) => big);
  addDrop(water, { x, y: -20, r: 13, vx: 0, vy: 260, pull: 900, big: true });
};

export const hop = (water: Water, power = 1) => {
  "worklet";
  const { cat } = water;
  cat.smile = SMILE_SECONDS;
  if (cat.mode !== "held") {
    cat.vy -= 330 * power;
    cat.spin += (Math.random() < 0.5 ? -1 : 1) * 3.2 * power;
  }
};

/** High up and once around, for a second tap right after the first. */
const cannonball = (water: Water) => {
  "worklet";
  const { cat } = water;
  cat.mode = "thrown";
  cat.skips = 0;
  cat.vx = 0;
  cat.vy = -540;
  cat.spin = (Math.random() < 0.5 ? -1 : 1) * 5.4;
  cat.smile = SMILE_SECONDS * 2;
};

/** Gets hold of the cat, if the finger is on it. */
export const grab = (water: Water, x: number, y: number) => {
  "worklet";
  const { cat } = water;
  if (water.place.catAt !== undefined || !(Math.hypot(x - cat.x, y - (cat.y - CAT_LIFT)) < GRAB_REACH)) {
    return false;
  }
  cat.mode = "held";
  cat.gripX = cat.x - x;
  cat.gripY = cat.y - y;
  cat.toX = cat.x;
  cat.toY = cat.y;
  cat.wasX = cat.x;
  cat.wasY = cat.y;
  cat.pullX = 0;
  cat.pullY = 0;
  cat.under = 0;
  cat.smile = SMILE_SECONDS;
  return true;
};

/** Takes the cat along. False once it is not held any more, because it got away. */
export const drag = (water: Water, x: number, y: number) => {
  "worklet";
  const { cat } = water;
  if (cat.mode !== "held") {
    return false;
  }
  if (Number.isFinite(x) && Number.isFinite(y)) {
    cat.toX = x + cat.gripX;
    cat.toY = y + cat.gripY;
  }
  return true;
};

const swimUp = (cat: Cat) => {
  "worklet";
  cat.mode = "swimming";
  cat.rise = cat.under > CORK_SECONDS ? SWIM_UP_SPEED : CORK_SPEED;
  cat.vx = clamp(cat.vx, -200, 200);
  cat.vy = clamp(cat.vy, -CORK_SPEED, CORK_SPEED);
  cat.stroke = 0;
};

/** Lets go of the cat. It flies if the finger was fast. `dropped` is for a finger that Android took away. */
export const release = (water: Water, dropped = false) => {
  "worklet";
  const { cat } = water;
  if (cat.mode !== "held") {
    return;
  }
  const vx = dropped ? 0 : clamp(cat.pullX, -MAX_THROW_VX, MAX_THROW_VX);
  const vy = dropped ? 0 : clamp(cat.pullY, -MAX_THROW_VY, MAX_THROW_VY);
  const depth = cat.y - surfaceAt(water, cat.x);
  const fast = Math.hypot(vx, vy) >= THROW_SPEED;
  // A push down is not a throw, unless there is air below.
  if (depth < -LIFT_OFF || (fast && depth < DUNK_DEPTH && vy < Math.abs(vx) * 0.5)) {
    const flat = fast && Math.abs(vy) < Math.abs(vx) * 0.6;
    cat.mode = "thrown";
    cat.skips = flat ? SKIPS : 0;
    cat.vx = vx;
    cat.vy = flat ? Math.min(vy, -170) : vy;
    cat.spin = vx / 130;
    cat.smile = SMILE_SECONDS;
    return;
  }
  swimUp(cat);
};

/** Pushes what is under the finger: the cat hops, a digit goes under and the water makes a wave. */
export const poke = (water: Water, x: number, y: number) => {
  "worklet";
  const { cat } = water;
  if (Math.hypot(x - cat.x, y - (cat.y - CAT_LIFT)) < CAT_SIZE * 0.45) {
    const again = water.seconds - cat.tappedAt;
    cat.tappedAt = water.seconds;
    if (again > 0 && again < DOUBLE_TAP_SECONDS) {
      cannonball(water);
    } else {
      hop(water);
    }
    return;
  }
  const shown = digitsOf(water.shown);
  const digit = water.digits.find(
    (one, index) => shown[index] !== NO_DIGIT && Math.abs(x - one.x) < 56 && Math.abs(y - one.y + 30) < 90,
  );
  if (digit) {
    digit.vy += 330;
    digit.spin += x < digit.x ? -1.6 : 1.6;
    ripple(water, x, 9);
  } else if (y > surfaceAt(water, x) - 40) {
    ripple(water, x, 9);
  }
};

/** Follows a finger closely without ever overshooting. This is exact, so a slow frame does not shake it. */
const chase = (cat: Cat, at: "x" | "y", speed: "vx" | "vy", target: number, dt: number) => {
  "worklet";
  const eagerness = 28;
  const off = cat[at] - target;
  const push = (cat[speed] + eagerness * off) * dt;
  const left = Math.exp(-eagerness * dt);
  cat[at] = target + (off + push) * left;
  cat[speed] = (cat[speed] - eagerness * push) * left;
};

/** Waves and bubbles behind a cat that moves, but not so many that nothing else has room. */
const leaveWake = (water: Water, depth: number) => {
  "worklet";
  const { cat } = water;
  const since = water.seconds - cat.wakeAt;
  if (Math.abs(depth) < 30 && Math.abs(cat.x - cat.wakeX) > 18 && (since > 0.12 || since < 0)) {
    cat.wakeAt = water.seconds;
    cat.wakeX = cat.x;
    ripple(water, cat.x, Math.min(7, 2 + Math.abs(cat.vx) / 110));
    if (water.bubbles.length < MAX_BUBBLES - SPARE_BUBBLES) {
      addBubble(water, cat.x - Math.sign(cat.vx) * 30, cat.y + 24, 1.2 + Math.random() * 1.6);
    }
  }
};

const breatheOut = (water: Water) => {
  "worklet";
  const { cat } = water;
  const since = water.seconds - cat.breathAt;
  if (since < 0 || since > 0.28) {
    cat.breathAt = water.seconds;
    if (cat.straw > 0.5) {
      ripple(water, cat.x + 28, 2.5);
    } else if (water.bubbles.length < MAX_BUBBLES - SPARE_BUBBLES) {
      addBubble(water, cat.x + (Math.random() - 0.5) * 26, cat.y - CAT_LIFT - 6, 1.6 + Math.random() * 2.6);
    }
  }
};

const holdCat = (water: Water, surface: number, slope: number, dt: number) => {
  "worklet";
  const { cat } = water;
  const steady = 1 - Math.exp(-25 * dt);
  cat.pullX += ((cat.toX - cat.wasX) / dt - cat.pullX) * steady;
  cat.pullY += ((cat.toY - cat.wasY) / dt - cat.pullY) * steady;
  cat.wasX = cat.toX;
  cat.wasY = cat.toY;
  // The deeper it is, the harder it pushes back.
  const room = clamp(water.place.height - FLOOR_ROOM - surface, 1, DEEPEST);
  const deep = cat.toY - surface;
  const y = deep > 0 ? surface + room * (1 - Math.exp(-deep / room)) : Math.max(TOP_SAFE, cat.toY);
  chase(cat, "x", "vx", clamp(cat.toX, CAT_MARGIN, WIDTH - CAT_MARGIN), dt);
  chase(cat, "y", "vy", y, dt);

  const depth = cat.y - surface;
  let lean = clamp(cat.vx * 0.0011, -0.5, 0.5);
  if (depth > DUNK_DEPTH) {
    if (cat.under === 0) {
      cat.hasStraw = !cat.hasStraw;
    }
    cat.under += dt;
    lean += Math.sin(water.seconds * 9) * 0.13;
    breatheOut(water);
  } else {
    cat.under = 0;
    if (depth > -LIFT_OFF) {
      lean += Math.atan(slope) * 0.9;
    }
  }
  cat.spin += ((lean - cat.turn) * 90 - cat.spin * 12) * dt;
  if (depth < DUNK_DEPTH || cat.straw > 0.5) {
    cat.smile = Math.max(cat.smile, 0.3);
  }
  leaveWake(water, depth);
  if (cat.under > ESCAPE_SECONDS) {
    for (let i = 0; i < 6; i += 1) {
      addBubble(water, cat.x + (Math.random() - 0.5) * 60, cat.y - Math.random() * 50, 2 + Math.random() * 3);
    }
    cat.spin += 5;
    cat.smile = SMILE_SECONDS * 2;
    swimUp(cat);
  }
};

const flyCat = (water: Water, surface: number, dt: number) => {
  "worklet";
  const { cat } = water;
  cat.vy += GRAVITY * dt;
  cat.x += cat.vx * dt;
  cat.y += cat.vy * dt;
  cat.spin *= Math.exp(-0.3 * dt);
  if (cat.vy <= 0 || cat.y < surface) {
    return;
  }
  if (cat.skips > 0 && Math.abs(cat.vx) > 240 && cat.vy < Math.abs(cat.vx) * 0.8) {
    cat.skips -= 1;
    splash(water, cat.x, 0.6);
    cat.y = surface;
    cat.vx *= 0.78;
    cat.vy = -clamp(cat.vy * 0.8, 130, 230);
    return;
  }
  const power = clamp(cat.vy / 420, 0.6, 1.4);
  splash(water, cat.x, power);
  for (const digit of water.digits) {
    if (Math.abs(digit.x - cat.x) < 95) {
      digit.vy += 110 * power;
    }
  }
  cat.mode = "swimming";
  cat.rise = CORK_SPEED;
  cat.vx *= 0.4;
  cat.vy *= 0.35;
  cat.spin *= 0.4;
  cat.stroke = 0;
};

const swimCat = (water: Water, surface: number, slope: number, dt: number) => {
  "worklet";
  const { cat } = water;
  const depth = cat.y - surface;
  const before = cat.stroke;
  cat.stroke += dt * 7;
  const kick = Math.sin(cat.stroke);
  const away = cat.home - cat.x;
  const speed = Math.sign(away) * Math.min(115, 30 + Math.abs(away)) * (1 + 0.35 * kick);
  cat.vx += (speed - cat.vx) * (1 - Math.exp(-4 * dt));
  if (depth > 30) {
    cat.vy += (-cat.rise * (0.8 + 0.2 * kick) - cat.vy) * (1 - Math.exp(-8 * dt));
    breatheOut(water);
  } else {
    cat.vy += (depth < -LIFT_OFF ? GRAVITY : -depth * 95 - cat.vy * 5) * dt;
  }
  cat.x += cat.vx * dt;
  cat.y += cat.vy * dt;
  const lean = Math.atan(slope) * 0.9 + kick * 0.1;
  cat.spin += ((lean - cat.turn) * 55 - cat.spin * 6) * dt;
  if (Math.floor(before / (2 * Math.PI)) !== Math.floor(cat.stroke / (2 * Math.PI)) && Math.abs(depth) < 30) {
    ripple(water, cat.x, 4);
  }
  if (Math.abs(away) < 8 && Math.abs(depth) < LIFT_OFF) {
    cat.mode = "floating";
  }
};

const floatCat = (water: Water, surface: number, slope: number, dt: number) => {
  "worklet";
  const { cat } = water;
  const flying = cat.y < surface - LIFT_OFF;
  cat.vy += (flying ? GRAVITY : (surface - cat.y) * 95 - cat.vy * 5) * dt;
  cat.y += cat.vy * dt;
  cat.spin += ((Math.atan(slope) * 0.9 - cat.turn) * 55 - cat.spin * 4) * dt;
  cat.vx += ((cat.home - cat.x) * 3 + slope * 260 - cat.vx * 1.6) * dt;
  if (cat.settle > 0) {
    cat.settle = cat.settle < 1 ? 0 : cat.settle * Math.exp(-9 * dt);
    cat.y = clamp(cat.y, surface - LIFT_OFF - cat.settle, surface + LIFT_OFF + cat.settle);
  }
  // It must not cover the number. A phone that is held at a steep angle lets it slide a little further.
  const slide = Math.max(0, Math.abs(water.tilt) - 14) * 0.8;
  const reach = 8 + cat.settle;
  cat.x = clamp(cat.x + cat.vx * dt, cat.home - reach - slide / 2, cat.home + reach + slide);
};

/** The digits are light, and bob when the cat brushes past. */
const brushDigits = (water: Water, dt: number) => {
  "worklet";
  const { cat } = water;
  const shown = digitsOf(water.shown);
  const speed = Math.min(500, Math.hypot(cat.vx, cat.vy));
  for (let index = 0; index < water.digits.length; index += 1) {
    const digit = water.digits[index];
    if (
      digit &&
      shown[index] !== NO_DIGIT &&
      Math.abs(digit.x - cat.x) < 75 &&
      Math.abs(digit.y - cat.y) < 75
    ) {
      digit.vy += speed * 1.2 * dt;
      digit.spin += clamp(cat.vx, -500, 500) * 0.012 * dt;
    }
  }
};

const moveCat = (water: Water, dt: number) => {
  "worklet";
  const { cat, place } = water;
  cat.home += ((place.catAt ?? spotsFor(water.shown).cat) - cat.home) * (1 - Math.exp(-5 * dt));
  const surface = surfaceAt(water, cat.x);
  const slope = slopeAt(water, cat.x, 34);
  if (place.catAt !== undefined && cat.mode !== "floating") {
    // The screen closes into the card on Home, so it has to be back soon.
    cat.settle = Math.max(Math.abs(cat.x - cat.home), Math.abs(cat.y - surface));
    cat.mode = "floating";
    cat.vx = 0;
    cat.vy = 0;
    cat.spin = 0;
  }
  const before = cat.y - surface;
  if (cat.mode === "held") {
    holdCat(water, surface, slope, dt);
  } else if (cat.mode === "thrown") {
    flyCat(water, surface, dt);
  } else if (cat.mode === "swimming") {
    swimCat(water, surface, slope, dt);
  } else {
    floatCat(water, surface, slope, dt);
  }
  const depth = cat.y - surface;
  if (cat.mode === "held") {
    if (before < 0 !== depth < 0 && Math.abs(cat.vy) > 160) {
      splash(water, cat.x, 0.5);
    }
  } else if (cat.mode !== "thrown") {
    if (depth >= -LIFT_OFF && cat.vy > 210 && before < 0) {
      splash(water, cat.x, 0.8);
      cat.vy *= 0.3;
    } else if (before > 0 && depth <= 0 && cat.vy < -150 && cat.mode === "swimming") {
      splash(water, cat.x, 0.6);
    }
  }
  if (cat.mode !== "floating") {
    brushDigits(water, dt);
    if (cat.x < CAT_MARGIN || cat.x > WIDTH - CAT_MARGIN) {
      cat.x = clamp(cat.x, CAT_MARGIN, WIDTH - CAT_MARGIN);
      cat.vx *= -0.55;
      cat.spin *= -0.6;
    }
  }
  if (place.catAt === undefined && cat.y < TOP_SAFE) {
    cat.y = TOP_SAFE;
    cat.vy = Math.abs(cat.vy) * 0.2;
  }
  cat.turn += cat.spin * dt;
  // The short way back up after a somersault.
  cat.turn -= 2 * Math.PI * Math.round(cat.turn / (2 * Math.PI));
  const breathing =
    cat.mode === "held" && cat.hasStraw && cat.under > STRAW_SECONDS && depth > STRAW_DEPTH ? 1 : 0;
  cat.straw += (breathing - cat.straw) * (1 - Math.exp(-12 * dt));
  const ahead = cat.mode === "swimming" && cat.home < cat.x - 24 ? -1 : 1;
  cat.face += (ahead - cat.face) * (1 - Math.exp(-10 * dt));
  cat.smile -= dt;
  cat.blink -= dt;
  if (cat.blink < -0.13) {
    cat.blink = 1.6 + Math.random() * 3;
  }
};

/** The straw for the shader: the x and y of its top, the y of its lower end at the mouth, and how much of it shows. */
export const strawOf = (water: Water, into: Array<number>) => {
  "worklet";
  const { cat } = water;
  const mouth = cat.y - CAT_LIFT - 3;
  const top = Math.max(TOP_SAFE, surfaceAt(water, cat.x + 28) - STRAW_ABOVE);
  into[0] = cat.x + 28;
  into[1] = mouth + (Math.min(mouth, top) - mouth) * cat.straw;
  into[2] = mouth;
  into[3] = cat.straw < 0.02 ? 0 : cat.straw;
};

const moveDigits = (water: Water, dt: number) => {
  "worklet";
  const shown = digitsOf(water.shown);
  const spots = spotsFor(water.shown);
  for (const [index, digit] of water.digits.entries()) {
    digit.x += ((index === 0 ? spots.tens : spots.ones) - digit.x) * (1 - Math.exp(-5 * dt));
    if (shown[index] === NO_DIGIT) {
      // It waits under water, and comes up once it is needed.
      digit.y = water.level + 110;
      digit.vy = 0;
      continue;
    }
    digit.sunk += ((water.place.catAt === undefined ? 0 : 1) - digit.sunk) * (1 - Math.exp(-7 * dt));
    const { x } = digit;
    digit.vy += ((surfaceAt(water, x) + digit.sunk * HIDDEN_BELOW - digit.y) * 60 - digit.vy * 3.4) * dt;
    digit.y += digit.vy * dt;
    digit.spin += ((Math.atan(slopeAt(water, x, 40)) * 0.8 - digit.turn) * 40 - digit.spin * 2.6) * dt;
    digit.turn += digit.spin * dt;
  }
};

const moveDrops = (water: Water, dt: number) => {
  "worklet";
  let landed: Array<Drop> | undefined;
  keep(water.drops, (drop) => {
    drop.vy += drop.pull * dt;
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    if (drop.vy > 0 && drop.y > surfaceAt(water, drop.x) + drop.r * 0.4) {
      if (drop.big) {
        landed ??= [];
        landed.push(drop);
      }
      return false;
    }
    return true;
  });
  for (const { x } of landed ?? []) {
    splash(water, x, 1.3);
    if (Math.abs(x - water.cat.x) < 90) {
      hop(water, 0.5);
    }
    water.cat.smile = SMILE_SECONDS;
  }
};

const moveBubbles = (water: Water, dt: number) => {
  "worklet";
  water.nextBubble -= dt;
  if (water.nextBubble < 0) {
    water.nextBubble = 0.35 + Math.random() * 0.6;
    addBubble(water, Math.random() * WIDTH, water.place.height, 1 + Math.random() * 2.4);
  }
  keep(water.bubbles, (bubble) => {
    bubble.phase += dt * 5;
    bubble.y -= (22 + bubble.r * 13) * dt;
    bubble.x += Math.sin(bubble.phase) * 10 * dt;
    return bubble.y > surfaceAt(water, bubble.x) + bubble.r;
  });
};

/** A drop from each side of both digits. */
const celebrate = (water: Water) => {
  "worklet";
  hop(water, 1.5);
  for (const x of [40, 90, 270, 320]) {
    addDrop(water, {
      x,
      y: surfaceAt(water, x) - 8,
      r: 3 + Math.random() * 3.5,
      vx: (Math.random() - 0.5) * 60,
      vy: -300 - Math.random() * 170,
      pull: 900,
      big: false,
    });
  }
};

/** Moves everything on by a part of a second. */
export const step = (water: Water, dt: number) => {
  "worklet";
  water.seconds += dt;
  if (water.next !== water.now && !water.drops.some(({ big }) => big)) {
    if (water.next.filled >= 1 && water.now.filled < 1) {
      celebrate(water);
    }
    water.now = water.next;
  }
  water.levelSpeed +=
    ((levelFor(water.now.filled, water.place) - water.level) * 46 - water.levelSpeed * 8.5) * dt;
  water.level += water.levelSpeed * dt;
  water.shown += (water.now.glasses - water.shown) * (1 - Math.exp(-7 * dt));
  water.tilt += (water.tiltTo - water.tilt) * (1 - Math.exp(-6 * dt));
  water.lift += (water.place.lift - water.lift) * (1 - Math.exp(-8 * dt));
  water.murk += (water.place.murk - water.murk) * (1 - Math.exp(-8 * dt));
  for (const wave of water.ripples) {
    wave.age += dt;
  }
  keep(water.ripples, ({ age }) => age < RIPPLE_SECONDS);
  moveCat(water, dt);
  moveDigits(water, dt);
  moveDrops(water, dt);
  moveBubbles(water, dt);
};
