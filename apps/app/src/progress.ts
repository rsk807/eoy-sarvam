import { z } from "zod";

import type { Me } from "@/me";
import { DAY_MS, dayInIndia } from "@/time";

/** What the widget shows. It is kept on the phone, so the widget also works with no internet. */
export const progressSchema = z.object({
  streak: z.number(),
  /** The last day in India with a finished task. */
  activeOn: z.string().nullable(),
  coins: z.object({
    mind: z.number(),
    health: z.number(),
    strength: z.number(),
    charisma: z.number(),
  }),
});
export type Progress = z.infer<typeof progressSchema>;

export const progressOf = ({
  streak,
  activeDays,
  balances,
}: Pick<Me, "streak" | "activeDays" | "balances">): Progress => ({
  streak,
  // The phone has no toSorted.
  activeOn: [...activeDays].sort().at(-1) ?? null,
  coins: balances,
});

/** The streak at that moment. It ends by itself after a day without a task, also when the server was not asked. */
export const streakAt = ({ streak, activeOn }: Progress, at: number) =>
  activeOn !== null && activeOn >= dayInIndia(at - DAY_MS) ? streak : 0;
