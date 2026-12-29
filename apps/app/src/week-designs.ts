import { getISOWeek, getISOWeekYear, getISOWeeksInYear, parseISO } from "date-fns";

import type { SkyName } from "@/week-skies";

export const MOTIFS = ["alpine", "ocean", "city", "terraces", "dunes", "forest", "kites", "cairns"] as const;
export type Motif = (typeof MOTIFS)[number];

export const SKY_NAMES = [
  "alpine",
  "dawn",
  "golden",
  "monsoon",
  "starry",
  "aurora",
  "coral",
] as const satisfies ReadonlyArray<SkyName>;

export type WeekDesign = {
  id: `${Motif}-${SkyName}`;
  motif: Motif;
  sky: SkyName;
  /** The first card had a photo behind the mountains, and still has. Every other sky is drawn. */
  photo: boolean;
};

const designFor = (motif: Motif, sky: SkyName): WeekDesign => ({
  id: `${motif}-${sky}`,
  motif,
  sky,
  photo: motif === "alpine" && sky === "alpine",
});

/** Three more than the 53 weeks of the longest year. */
export const WEEK_DESIGNS = MOTIFS.flatMap((motif) => SKY_NAMES.map((sky) => designFor(motif, sky)));

/** An FNV-1a hash. */
const hashOf = (text: string) => {
  let hash = 0x81_1c_9d_c5;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01_00_01_93);
  }
  return hash >>> 0;
};

/** Mulberry32, so the same seed gives the same numbers on every phone. */
const randomFrom = (seed: string) => {
  let state = hashOf(seed);
  return () => {
    state = (state + 0x6d_2b_79_f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
};

/** Fisher–Yates. */
const shuffled = <Item>(items: ReadonlyArray<Item>, seed: string) => {
  const random = randomFrom(seed);
  const rest = [...items];
  return items.flatMap(() => rest.splice(Math.floor(random() * rest.length), 1));
};

/**
 * Eight weeks in a row show the eight motifs, in another order each time. Each motif goes once
 * through its own order of the skies, so no two weeks of a year can get the same design.
 */
const motifsOf = (seed: string, round: number) => shuffled(MOTIFS, `${seed}/${round}`);

/** Week 52 or 53 is never one of the first two of its eight, so swapping those cannot change it. */
const lastMotifOf = (user: string, year: number) => {
  const last = getISOWeeksInYear(new Date(year, 6, 1)) - 1;
  return motifsOf(`${user}/${year}`, Math.floor(last / MOTIFS.length))[last % MOTIFS.length];
};

/** For an older API, which does not say whose week it is. */
const ANYONE = "dopify";

/** The design for a week that starts on this Monday, such as 2026-12-28. The same on every phone and offline. */
export const designOf = (userId: string | undefined, from: string): WeekDesign => {
  const monday = parseISO(from);
  const year = getISOWeekYear(monday);
  const week = getISOWeek(monday) - 1;
  const user = userId || ANYONE;
  const seed = `${user}/${year}`;
  const round = Math.floor(week / MOTIFS.length);
  const [first, second, ...others] = motifsOf(seed, round);
  const before = round === 0 ? lastMotifOf(user, year - 1) : motifsOf(seed, round - 1)[MOTIFS.length - 1];
  const motif = (first === before ? [second, first, ...others] : [first, second, ...others])[
    week % MOTIFS.length
  ];
  const sky = motif && shuffled(SKY_NAMES, `${seed}/${motif}`)[round];
  if (!motif || !sky) {
    throw new Error(`no design for the week of ${from}`);
  }
  return designFor(motif, sky);
};
