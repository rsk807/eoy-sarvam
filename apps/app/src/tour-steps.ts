/** Every chapter with what the cat points at, in order. Its first word on Home and its last word point at nothing. */
export const CHAPTERS = [
  { id: "home", stops: ["home", "agent", "streak", "clock", "water", "todos", "next", "chai"] },
  { id: "earn", stops: ["plus", "addTodo", "addWater", "addBook", "addMaths", "addGym", "addCall"] },
  { id: "tasks", stops: ["daily", "board", "proof"] },
  { id: "friends", stops: ["people", "addFriend", "friends", "ranks"] },
  {
    id: "profile",
    stops: ["flame", "coins", "apps", "body", "bedtime", "reminders", "laptops", "look", "done"],
  },
] as const;

export type ChapterId = (typeof CHAPTERS)[number]["id"];
export type Stop = (typeof CHAPTERS)[number]["stops"][number];
type Step = {
  chapter: ChapterId;
  stop: Stop;
  /** Its place in the chapter, from 1. */ place: number;
  of: number;
};

export const STEPS: ReadonlyArray<Step> = CHAPTERS.flatMap(({ id, stops }) =>
  stops.map((stop, index) => ({ chapter: id, stop, place: index + 1, of: stops.length })),
);
export const LAST_STEP = STEPS.length - 1;

export const stepAt = (index: number): Step => {
  const step = STEPS[index];
  if (!step) {
    throw new Error(`The tour has no step ${index}`);
  }
  return step;
};

export const firstStepOf = (chapter: ChapterId) => STEPS.findIndex((step) => step.chapter === chapter);

/** Where skipping the rest of a chapter leads. After the last chapter only the goodbye is left. */
export const afterChapter = (index: number) => {
  const { chapter } = stepAt(index);
  const next = STEPS.findIndex((step, other) => other > index && step.chapter !== chapter);
  return next === -1 ? LAST_STEP : next;
};

export type Place = { x: number; y: number; width: number; height: number };
/** The part of the screen the cat can use. Its top is where the status bar ends. */
type Room = { width: number; height: number; top: number };
type Size = { width: number; height: number };

/** Between the bubble and what is above or below it. */
export const GAP = 12;
const SIDE = 8;
/** What covers the end of a page, which is the tab bar. */
const COVERED = 88;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** From the top of the bubble to the feet of the cat, with the bubble above the cat. */
const tallOf = (cat: Size, bubble: number) => bubble + GAP + cat.height;
/** Under the target it is enough when half of the cat shows. */
const tallBelow = (cat: Size, bubble: number) => GAP + bubble + GAP + cat.height / 2;

const fits = (target: Place, room: Room, cat: Size, bubble: number) => ({
  above: target.y - room.top >= tallOf(cat, bubble),
  below: room.height - target.y - target.height >= tallBelow(cat, bubble),
});

/**
 * Where the cat goes, with its bubble right above it. It sits on the target, or stands under it when there is no
 * room above. On a small screen it may cover a part of the target, but the bubble never leaves the screen.
 */
export const placeCat = (target: Place | undefined, room: Room, cat: Size, bubble: number) => {
  const highest = room.top + bubble + GAP;
  const lowest = Math.max(highest, room.height - cat.height / 2);
  if (!target) {
    return {
      x: (room.width - cat.width) / 2,
      y: clamp(room.height * 0.68 - cat.height, highest, lowest),
    };
  }
  const { above, below } = fits(target, room, cat, bubble);
  const spaceBelow = room.height - target.y - target.height;
  const under = !above && (below || spaceBelow > target.y - room.top);
  return {
    x: clamp(target.x + (target.width - cat.width) / 2, SIDE, room.width - cat.width - SIDE),
    y: clamp(
      under ? target.y + target.height + GAP + bubble + GAP : target.y - cat.height + 2,
      highest,
      lowest,
    ),
  };
};

/** How far down the page has to scroll to show the target with room for the cat. Less than 0 is up. */
export const scrollFor = (target: Place, room: Room, cat: Size, bubble: number) => {
  const end = room.height - COVERED;
  const shows = target.y >= room.top && target.y + target.height <= end;
  const { above, below } = fits(target, room, cat, bubble);
  if (shows && (above || below)) {
    return 0;
  }
  return target.y - Math.max(room.top, Math.min(room.top + tallOf(cat, bubble), end - target.height));
};
