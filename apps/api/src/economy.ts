export const CURRENCIES = ["mind", "health", "strength", "charisma"] as const;
export type Currency = (typeof CURRENCIES)[number];
export type Balances = Record<Currency, number>;

/** What 5 minutes costs while the agent is idle. */
export const BASE_PRICES: Balances = { mind: 4, health: 3, strength: 2, charisma: 1 };
/** Scrolling costs double while the agent works. */
export const WORKING_MULTIPLIER = 2;

/** Nobody can check that a glass was really drunk, so only the first few each day earn Health. */
export const WATER_DAILY_CAP = 6;
export const EMERGENCY_MINUTES = 2;
/** Mind for one chapter, and again for passing its quiz. */
export const READING_REWARD = 2;
/** Right answers out of four. */
export const QUIZ_PASS = 3;
/**
 * What one person can make the server fetch or pay for in a day. Anything already saved is free.
 * A long chapter is about seven parts of audio. A translated chapter and its quiz count as two translations.
 */
export const DAILY_LIMITS = { audio: 30, quiz: 8, book: 20, translation: 20 };
/** Points of all time, days in a row, and points since Monday. */
export const BOARDS = ["score", "streak", "week"] as const;
export type Board = (typeof BOARDS)[number];
/** How many people each board lists. */
export const RANKS_SHOWN = 50;
/** A laptop that has been silent for this long counts as idle, so a crash cannot leave prices doubled. */
export const AGENT_TIMEOUT_MS = 15 * 60_000;

export const priceOf = (currency: Currency, minutes: number, working: boolean) =>
  BASE_PRICES[currency] * (minutes / 5) * (working ? WORKING_MULTIPLIER : 1);

const indiaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
/** The date in India, as YYYY-MM-DD. */
export const dayOf = (date: Date) => indiaDay.format(date);

const DAY_MS = 24 * 60 * 60_000;

export const yesterdayOf = (now: Date) => dayOf(new Date(now.getTime() - DAY_MS));

/** The Monday of this week in India, as YYYY-MM-DD. */
export const weekStartOf = (now: Date) => {
  const daysSinceMonday = (new Date(dayOf(now)).getUTCDay() + 6) % 7;
  return dayOf(new Date(now.getTime() - daysSinceMonday * DAY_MS));
};

/** Days in a row with a finished task. Today does not break the streak until it is over. */
export const streakOf = (activeDays: Iterable<string>, now: Date) => {
  const days = new Set(activeDays);
  let time = now.getTime();
  if (!days.has(dayOf(now))) {
    time -= DAY_MS;
  }
  let streak = 0;
  while (days.has(dayOf(new Date(time)))) {
    streak += 1;
    time -= DAY_MS;
  }
  return streak;
};
