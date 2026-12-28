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
  cat: {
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
  };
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
    cat: { x: catAt, home: catAt, y: level, vx: 0, vy: 0, turn: 0, spin: 0, smile: 0, blink: 2 },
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

/** One drop from the top of the screen, just beside the cat. */
export const pour = (water: Water) => {
  "worklet";
  const side = Math.random() < 0.5 ? -1 : 1;
  const x = clamp(water.cat.home + side * 60, 30, WIDTH - 30);
  // The small drops of the last splash make room for it.
  water.drops = water.drops.filter(({ big }) => big);
  addDrop(water, { x, y: -20, r: 13, vx: 0, vy: 260, pull: 900, big: true });
};

export const hop = (water: Water, power = 1) => {
  "worklet";
  water.cat.vy -= 330 * power;
  water.cat.spin += (Math.random() < 0.5 ? -1 : 1) * 3.2 * power;
  water.cat.smile = SMILE_SECONDS;
};

/** Pushes what is under the finger: the cat hops, a digit goes under and the water makes a wave. */
export const poke = (water: Water, x: number, y: number) => {
  "worklet";
  const { cat } = water;
  if (Math.hypot(x - cat.x, y - (cat.y - CAT_LIFT)) < CAT_SIZE * 0.45) {
    hop(water);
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

const moveCat = (water: Water, dt: number) => {
  "worklet";
  const { cat } = water;
  cat.home += ((water.place.catAt ?? spotsFor(water.shown).cat) - cat.home) * (1 - Math.exp(-5 * dt));
  const surface = surfaceAt(water, cat.x);
  const slope = slopeAt(water, cat.x, 34);
  const flying = cat.y < surface - 14;
  cat.vy += (flying ? 900 : (surface - cat.y) * 95 - cat.vy * 5) * dt;
  cat.y += cat.vy * dt;
  if (!flying && cat.vy > 210) {
    splash(water, cat.x, 0.8);
    cat.vy *= 0.3;
  }
  cat.spin += ((Math.atan(slope) * 0.9 - cat.turn) * 55 - cat.spin * 4) * dt;
  cat.turn += cat.spin * dt;
  cat.vx += ((cat.home - cat.x) * 3 + slope * 260 - cat.vx * 1.6) * dt;
  // It must not cover the number.
  cat.x = clamp(cat.x + cat.vx * dt, cat.home - 8, cat.home + 8);
  cat.smile -= dt;
  cat.blink -= dt;
  if (cat.blink < -0.13) {
    cat.blink = 1.6 + Math.random() * 3;
  }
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
  const landed: Array<Drop> = [];
  water.drops = water.drops.filter((drop) => {
    drop.vy += drop.pull * dt;
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    if (drop.vy > 0 && drop.y > surfaceAt(water, drop.x) + drop.r * 0.4) {
      landed.push(drop);
      return false;
    }
    return true;
  });
  for (const drop of landed) {
    if (drop.big) {
      splash(water, drop.x, 1.3);
      water.cat.smile = SMILE_SECONDS;
    }
  }
};

const moveBubbles = (water: Water, dt: number) => {
  "worklet";
  water.nextBubble -= dt;
  if (water.nextBubble < 0) {
    water.nextBubble = 0.35 + Math.random() * 0.6;
    addBubble(water, Math.random() * WIDTH, water.place.height, 1 + Math.random() * 2.4);
  }
  water.bubbles = water.bubbles.filter((bubble) => {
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
  water.ripples = water.ripples.filter(({ age }) => age < RIPPLE_SECONDS);
  moveCat(water, dt);
  moveDigits(water, dt);
  moveDrops(water, dt);
  moveBubbles(water, dt);
};
