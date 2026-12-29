import { dayInIndia } from "@/time";
import type { Try } from "@/tries";

/** How long the question stays away after an answer, and how close together two tries are a pull. */
const CHECK_IN_MS = 15 * 60_000;
const MANY_TRIES = 3;

/** How many tries the day of the newest one had. */
export const triesThatDay = (tries: Array<Try>) => {
  const newest = tries.at(-1);
  const day = newest && dayInIndia(newest.at);
  return tries.filter(({ at }) => dayInIndia(at) === day).length;
};

/**
 * Whether the newest try is worth a question: the third of a day or later, or the second within 15 minutes.
 * It looks at when that try was and not at the clock, so the screen does not change while someone reads it.
 */
export const isCheckInDue = (tries: Array<Try>, lastCheckInAt: number | undefined) => {
  const newest = tries.at(-1);
  if (!newest || (lastCheckInAt !== undefined && Math.abs(newest.at - lastCheckInAt) < CHECK_IN_MS)) {
    return false;
  }
  const count = triesThatDay(tries);
  const before = tries.at(-2);
  return count >= MANY_TRIES || (count === 2 && before !== undefined && newest.at - before.at <= CHECK_IN_MS);
};

/** How often they stopped at a habit on one day in India, and at which try they last did. */
export type Caught = { day: string; count: number; tryAt: number };

/** Counts each try once, however often they give the answer. */
export const addCatch = (caught: Caught | undefined, tryAt: number): Caught => {
  const day = dayInIndia(tryAt);
  if (caught?.day !== day) {
    return { day, count: 1, tryAt };
  }
  return caught.tryAt === tryAt ? caught : { day, count: caught.count + 1, tryAt };
};
