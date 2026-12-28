import type { InferResponseType } from "hono/client";

import type { api } from "@/api";
import { DAY_MS } from "@/time";

/** The week that the card shows. */
export type Week = NonNullable<InferResponseType<typeof api.week.$get, 200>["week"]>;

/** Enough tries to joke about, even in a week with nothing else in it. */
const MANY_TRIES = 5;

const midnight = (day: string) => Date.parse(`${day}T00:00:00+05:30`);

/** The first and last millisecond of the week in India. */
export const boundsOf = ({ from, to }: Pick<Week, "from" | "to">) => {
  return [midnight(from), midnight(to) + DAY_MS - 1] as const;
};

/** Picks the joke, and the small numbers that go below it. */
export const cardOf = ({ days, minutes, streak, topCoin }: Week, tries: number) => {
  const active = days.filter((coins) => coins > 0).length;
  const most = Math.max(...days);
  const flat = active <= 1 && tries < MANY_TRIES;
  const joke = flat
    ? ({ kind: "flat" } as const)
    : tries >= MANY_TRIES
      ? ({ kind: "tries", value: tries } as const)
      : minutes > 0
        ? ({ kind: "minutes", value: minutes } as const)
        : ({ kind: "coins", value: days.reduce((sum, coins) => sum + coins, 0) } as const);
  return {
    joke,
    minutes: joke.kind === "minutes" ? 0 : minutes,
    streak: flat ? 0 : streak,
    active: flat ? active : 0,
    topCoin,
    /** The day that gets the flag. Undefined without any coins. */
    best: most > 0 ? days.indexOf(most) : undefined,
  };
};
