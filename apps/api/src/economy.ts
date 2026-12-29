export const CURRENCIES = ["mind", "health", "strength", "charisma"] as const;
export type Currency = (typeof CURRENCIES)[number];
export type Balances = Record<Currency, number>;

/** What a break takes of each coin it is paid with. */
export const COIN_PRICES: Balances = { mind: 2, health: 2, strength: 1, charisma: 1 };
/** How many different coins a break of 5 or 10 minutes takes, so that nobody gets by on one kind of task. */
export const BREAK_KINDS = { 5: 2, 10: 3 } as const;
export type BreakMinutes = keyof typeof BREAK_KINDS;
/** Everything pays double while the agent works. */
export const WORKING_MULTIPLIER = 2;

/** Nobody can check that a glass was really drunk, so only the first few each day earn Health. */
export const WATER_DAILY_CAP = 6;
export const WATER_REWARD = 1;
/** Between two glasses, so nobody can add a whole day of them at once. */
export const WATER_WAIT_SECONDS = 10 * 60;
export const EMERGENCY_MINUTES = 2;
/** Mind for one chapter, and again for passing its quiz. */
export const READING_REWARD = 2;
/** Right answers out of four. */
export const QUIZ_PASS = 3;
/**
 * What one person can make the server fetch or pay for in a day. Anything already saved is free.
 * A long chapter is about seven parts of audio. A translated chapter and its quiz count as two translations.
 */
export const DAILY_LIMITS = {
  audio: 30,
  quiz: 8,
  book: 20,
  translation: 20,
  todo: 30,
  photo: 20,
  document: 5,
  /** Times that AI reads what someone did in a gym session. */
  workout: 10,
  speech: 40,
  /** People asked to be friends. A wrong username counts too, so nobody can guess their way through. */
  friend: 20,
};
/** What a to-do pays once AI accepts its photo: by the due day, or after it. */
export const TODO_REWARDS = { onTime: 2, late: 1 };
/** No Charisma, because that is for time with other people. */
export const TODO_CURRENCIES = ["mind", "health", "strength"] as const;
/** More can be finished in a day, for no coins. */
export const TODOS_PAID_DAILY = 4;
export const TODO_MAX_DAYS = 30;
/** How much of a document is read, and how many to-dos it can become. */
export const DOCUMENT_PAGES = 10;
export const DOCUMENT_TODOS = 8;
export const DOCUMENT_BYTES = 10 * 1024 * 1024;

/** Why someone does not start a to-do, when AI can help, and how many minutes it asks them to try. */
export const STUCK_MINUTES = { too_big: 5, confusing: 3 } as const;
export const STUCK_REASONS = ["too_big", "confusing"] as const satisfies Array<keyof typeof STUCK_MINUTES>;
export type StuckReason = (typeof STUCK_REASONS)[number];
/** What a gym session pays, once a day. */
export const GYM_REWARD = 4;
/** From the start until the photo arrives. */
export const GYM_MIN_MINUTES = 20;
/** After this the session is over, so a timer from the morning cannot be used at night. */
export const GYM_MAX_MINUTES = 4 * 60;
export const MATHS_LEVELS = ["easy", "medium", "hard"] as const;
export type MathsLevel = (typeof MATHS_LEVELS)[number];
/** What a round of quick maths pays, and what it pays when it takes less than `fastSeconds`. */
export const MATHS_REWARDS: Record<MathsLevel, { coins: number; fastCoins: number; fastSeconds: number }> = {
  easy: { coins: 1, fastCoins: 2, fastSeconds: 30 },
  medium: { coins: 2, fastCoins: 3, fastSeconds: 60 },
  hard: { coins: 3, fastCoins: 4, fastSeconds: 120 },
};
export const MATHS_PROBLEMS = 10;
/** Solving fewer pays nothing, or skipping everything would earn coins. */
export const MATHS_PASS = 8;
/** Added to the time for each problem that was not solved. */
export const MATHS_SKIP_SECONDS = 5;
/** The phone counts down before it shows the first problem, and that is not part of the time. */
export const MATHS_COUNTDOWN_SECONDS = 3;
/** Across all levels. */
export const MATHS_ROUNDS_DAILY = 5;
/** What a challenge from a friend pays to each of the two. */
export const CHALLENGE_REWARD = 1;
/** How many one person can send to the same friend in a day. */
export const CHALLENGES_DAILY = 2;
/** What is left of a break after skipping, when half of it is under a minute. */
export const LAST_SECONDS = 15;
/** Each person is paid for only a few in a day, so two friends cannot farm coins. */
export const CHALLENGES_PAID_DAILY = 4;
/** What a long enough call with family pays. The phone checks its own call log and sends nothing about the call. */
export const CALL_REWARD = 1;
/** Nobody can check it, so only a few each day are paid. */
export const CALLS_PAID_DAILY = 2;
/** How many daily tasks everyone gets, and what finishing all of them pays on top, once a day. */
export const DAILY_TASKS = 3;
export const DAILY_BONUS = { currency: "mind", coins: 2 } as const;
/** Glasses for the daily task about water. */
export const DAILY_GLASSES = 4;
/** Points of all time, days in a row, and points since Monday. */
export const BOARDS = ["score", "streak", "week"] as const;
export type Board = (typeof BOARDS)[number];
/** How many people each board lists. */
export const RANKS_SHOWN = 50;
/** A laptop that has been silent for this long counts as idle, so a crash cannot leave rewards doubled. */
export const AGENT_TIMEOUT_MS = 15 * 60_000;
/** Shorter runs end too often to tell anyone about. */
export const AGENT_ALERT_MIN_MS = 5 * 60_000;
/** How long the agent has to stay idle before a run is over. Work that starts again sooner continues the same run. */
export const AGENT_GAP_MS = 60_000;
export const AGENT_ALERTS_DAILY = 8;

/** Whether these coins are as many different ones as the break takes. */
export const isMix = (minutes: BreakMinutes, coins: Array<Currency>) =>
  coins.length === BREAK_KINDS[minutes] && new Set(coins).size === coins.length;

const indiaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
/** The date in India, as YYYY-MM-DD. */
export const dayOf = (date: Date) => indiaDay.format(date);

const indiaTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
/** The time in India, as HH:MM on the 24 hour clock. */
export const timeOf = (date: Date) => indiaTime.format(date);

/** Midnight in India, at the start of that day. */
export const dayStartOf = (date: Date) => new Date(`${dayOf(date)}T00:00:00+05:30`);

const DAY_MS = 24 * 60 * 60_000;

/** Takes and returns YYYY-MM-DD. */
export const addDays = (day: string, count: number) =>
  new Date(Date.parse(day) + count * DAY_MS).toISOString().slice(0, 10);

export const yesterdayOf = (now: Date) => dayOf(new Date(now.getTime() - DAY_MS));

/** The Monday of this week in India, as YYYY-MM-DD. */
export const weekStartOf = (now: Date) => {
  const daysSinceMonday = (new Date(dayOf(now)).getUTCDay() + 6) % 7;
  return dayOf(new Date(now.getTime() - daysSinceMonday * DAY_MS));
};

/** The hour on Sunday in India from which the week that is ending has its card. */
const CARD_HOUR = 18;

/** The week that the card shows, and whether it is new, which lasts until the end of Monday. */
export const cardWeekOf = (now: Date) => {
  const monday = weekStartOf(now);
  const sunday = addDays(monday, 6);
  const isReady = now >= new Date(`${sunday}T${CARD_HOUR}:00:00+05:30`);
  return { from: isReady ? monday : addDays(monday, -7), isNew: isReady || dayOf(now) === monday };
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

/** What the cat can wear, one thing in each place. Its green scarf is free. */
export const CLOTHES = {
  cap: { place: "hat", currency: "strength", price: 6 },
  turban: { place: "hat", currency: "mind", price: 12 },
  santa: { place: "hat", currency: "charisma", price: 3 },
  headphones: { place: "hat", currency: "health", price: 8 },
  party: { place: "hat", currency: "charisma", price: 4 },
  crown: { place: "hat", currency: "mind", price: 20 },
  shades: { place: "face", currency: "strength", price: 6 },
  moustache: { place: "face", currency: "strength", price: 4 },
  pink: { place: "neck", currency: "health", price: 6 },
  blue: { place: "neck", currency: "mind", price: 6 },
  red: { place: "neck", currency: "health", price: 6 },
  mala: { place: "neck", currency: "mind", price: 10 },
} as const satisfies Record<string, { place: string; currency: Currency; price: number }>;
export type ClothesId = keyof typeof CLOTHES;
export const isClothes = (id: string): id is ClothesId => Object.hasOwn(CLOTHES, id);
