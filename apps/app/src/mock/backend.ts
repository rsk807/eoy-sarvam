/**
 * Stands in for the API until it is connected. Everything is saved on this phone, and nothing is sent anywhere.
 * The app reaches it only through `me.ts`, `reading.ts`, `welcome.tsx` and `setup/pair.tsx`, so those are the
 * files to change when the real API arrives.
 */
import { randomUUID } from "expo-crypto";
import { createMMKV } from "react-native-mmkv";
import { z } from "zod";

import placeholderAudio from "../../assets/placeholder-audio.mp3";
import chapters from "./chapters.json";
import { QUIZZES } from "./quizzes";

export const CURRENCIES = ["mind", "health", "strength", "charisma"] as const;
export type Currency = (typeof CURRENCIES)[number];
type Balances = Record<Currency, number>;

/** What 5 minutes costs while the agent is idle. */
const PRICES: Balances = { mind: 4, health: 3, strength: 2, charisma: 1 };
const WORKING_MULTIPLIER = 2;
const WATER_DAILY_CAP = 6;
const EMERGENCY_MINUTES = 2;
const READING_REWARD = 2;
/** What a family call must last, and what it earns. */
export const CALL_MINUTES = 3;
export const CALL_REWARD = 1;
const QUIZ_PASS = 3;
const WORDS_PER_MINUTE = 230;
/** Nobody reads this fast, so finishing sooner means the chapter was skipped. */
const SKIMMING_WORDS_PER_MINUTE = 700;

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
/** The demo agent works for 3 minutes, rests for 2, and repeats. */
const WORK_MS = 3 * MINUTE_MS;
const CYCLE_MS = 5 * MINUTE_MS;

const entrySchema = z.object({
  id: z.string(),
  key: z.string(),
  currency: z.enum(CURRENCIES),
  amount: z.number(),
  reason: z.enum(["water", "read", "quiz", "unlock"]),
  day: z.string(),
  at: z.number(),
});
type Entry = z.infer<typeof entrySchema>;

const stateSchema = z.object({
  username: z.string(),
  /** Every coin earned or spent. A balance is the sum of its entries. */
  ledger: z.array(entrySchema),
  unlocks: z.array(z.object({ key: z.string(), minutes: z.number() })),
  laptop: z.object({ id: z.string(), name: z.string(), pairedAt: z.number() }).nullable(),
  /** When each chapter was opened, by chapter and day. */
  openedAt: z.record(z.string(), z.number()),
});
type State = z.infer<typeof stateSchema>;

const storage = createMMKV({ id: "mock-backend" });
const STATE = "state";

const read = (): State | undefined => {
  const saved = storage.getString(STATE);
  return saved === undefined ? undefined : stateSchema.parse(JSON.parse(saved));
};

const write = (state: State) => {
  storage.set(STATE, JSON.stringify(state));
};

/** Long enough for loading states to be seen. */
const respond = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 300);
  });

const requireAccount = async () => {
  await respond();
  const state = read();
  if (!state) {
    throw new Error("No account on this phone");
  }
  return state;
};

/** The date in India, as YYYY-MM-DD. India is always 5.5 hours ahead of UTC. */
const dayOf = (time: number) => new Date(time + 5.5 * 60 * MINUTE_MS).toISOString().slice(0, 10);

const balancesOf = (ledger: ReadonlyArray<Entry>) => {
  const balances: Balances = { mind: 0, health: 0, strength: 0, charisma: 0 };
  for (const entry of ledger) {
    balances[entry.currency] += entry.amount;
  }
  return balances;
};

/** Adds coins once for each key, and returns how many were added. */
const earn = (state: State, entry: Pick<Entry, "key" | "currency" | "amount" | "reason">) => {
  if (state.ledger.some(({ key }) => key === entry.key)) {
    return 0;
  }
  const at = Date.now();
  state.ledger.push({ ...entry, id: randomUUID(), day: dayOf(at), at });
  write(state);
  return entry.amount;
};

/** Days in a row with a finished task. Today does not break the streak until it is over. */
const streakOf = (activeDays: ReadonlyArray<string>, now: number) => {
  let time = activeDays.includes(dayOf(now)) ? now : now - DAY_MS;
  let streak = 0;
  while (activeDays.includes(dayOf(time))) {
    streak += 1;
    time -= DAY_MS;
  }
  return streak;
};

const agentOf = ({ laptop }: State, now: number) => {
  if (!laptop) {
    return { working: false, since: null, lastStart: undefined };
  }
  const start = now - ((now - laptop.pairedAt) % CYCLE_MS);
  const working = now - start < WORK_MS;
  const lastStart = working ? start - CYCLE_MS : start;
  return {
    working,
    since: working ? new Date(start).toISOString() : null,
    lastStart: lastStart >= laptop.pairedAt ? lastStart : undefined,
  };
};

const TAKEN = new Set(["admin", "arjun", "sarvam", "test"]);

export const isUsernameFree = async (username: string) => {
  await respond();
  return !TAKEN.has(username) && read()?.username !== username;
};

/** The account that was used on this phone, which stays here after signing out. */
export const savedUsername = () => read()?.username;

/** Undefined when this phone has no account. */
export const signIn = async () => {
  await respond();
  return read() ? { token: randomUUID() } : undefined;
};

export const createAccount = async (username: string) => {
  await respond();
  write({ username, ledger: [], unlocks: [], laptop: null, openedAt: {} });
  return { token: randomUUID() };
};

/** Undefined when this phone has no account. */
export const getMe = async () => {
  await respond();
  const state = read();
  if (!state) {
    return undefined;
  }
  const now = Date.now();
  const today = dayOf(now);
  const earnings = state.ledger.filter(({ amount }) => amount > 0).toReversed();
  const activeDays = [...new Set(earnings.map(({ day }) => day))];
  const { working, since, lastStart } = agentOf(state, now);
  return {
    username: state.username,
    balances: balancesOf(state.ledger),
    prices: PRICES,
    priceMultiplier: working ? WORKING_MULTIPLIER : 1,
    water: {
      glasses: state.ledger.filter(({ reason, day }) => reason === "water" && day === today).length,
      cap: WATER_DAILY_CAP,
    },
    streak: streakOf(activeDays, now),
    activeDays,
    today,
    recent: earnings.slice(0, 5),
    agent: { working, since, laptop: working ? (state.laptop?.name ?? null) : null },
    recap:
      lastStart === undefined
        ? null
        : {
            seconds: WORK_MS / 1000,
            earned: earnings
              .filter(({ at }) => at >= lastStart && at < lastStart + WORK_MS)
              .reduce((total, { amount }) => total + amount, 0),
          },
    emergencyPass: !state.unlocks.some(({ key }) => key === `emergency:${today}`),
    laptops: state.laptop ? [{ id: state.laptop.id, name: state.laptop.name }] : [],
  };
};

/** Every glass is counted, but only the first few each day earn Health. */
export const logWater = async (key: string) => {
  const state = await requireAccount();
  const today = dayOf(Date.now());
  const glasses = state.ledger.filter(({ reason, day }) => reason === "water" && day === today).length;
  return earn(state, {
    key,
    currency: "health",
    amount: glasses < WATER_DAILY_CAP ? 1 : 0,
    reason: "water",
  });
};

export const findUnlock = async (key: string) => {
  const state = await requireAccount();
  return state.unlocks.find((unlock) => unlock.key === key);
};

export type Purchase = { currency: Currency; minutes: 5 | 10; expectedCost: number };

export const buyUnlock = async (key: string, { currency, minutes, expectedCost }: Purchase) => {
  const state = await requireAccount();
  const now = Date.now();
  const multiplier = agentOf(state, now).working ? WORKING_MULTIPLIER : 1;
  const cost = PRICES[currency] * (minutes / 5) * multiplier;
  // The agent may have started since the price was shown. Never charge more than the user agreed to.
  if (cost !== expectedCost) {
    return { ok: false, error: "price_changed" } as const;
  }
  if (balancesOf(state.ledger)[currency] < cost) {
    return { ok: false, error: "not_enough_coins" } as const;
  }
  state.unlocks.push({ key, minutes });
  state.ledger.push({
    id: randomUUID(),
    key,
    currency,
    amount: -cost,
    reason: "unlock",
    day: dayOf(now),
    at: now,
  });
  write(state);
  return { ok: true, minutes } as const;
};

/** Free, once a day. Undefined when today's is already used. */
export const takeEmergencyPass = async () => {
  const state = await requireAccount();
  const key = `emergency:${dayOf(Date.now())}`;
  if (state.unlocks.some((unlock) => unlock.key === key)) {
    return undefined;
  }
  state.unlocks.push({ key, minutes: EMERGENCY_MINUTES });
  write(state);
  return { minutes: EMERGENCY_MINUTES };
};

export const createPairingCode = async () => {
  await requireAccount();
  const code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
  return { code, expiresAt: Date.now() + 10 * MINUTE_MS };
};

/** Pairs at once, because there is no laptop to run the command on. */
export const pairDemoLaptop = async () => {
  const state = await requireAccount();
  state.laptop ??= { id: randomUUID(), name: "Demo laptop", pairedAt: Date.now() };
  write(state);
};

export const unpairLaptop = async (id: string) => {
  const state = await requireAccount();
  if (state.laptop?.id === id) {
    write({ ...state, laptop: null });
  }
};

const findChapter = (id: string) => {
  const chapter = chapters.find((item) => item.id === id);
  if (!chapter) {
    throw new Error(`No chapter ${id}`);
  }
  return chapter;
};

const wordsOf = (paragraphs: ReadonlyArray<string>) => paragraphs.join(" ").split(/\s+/).length;
const readKey = (id: string) => `read:${id}:${dayOf(Date.now())}`;
const quizKey = (id: string) => `quiz:${id}:${dayOf(Date.now())}`;

export const listChapters = async () => {
  const { ledger } = await requireAccount();
  const done = new Set(ledger.map(({ key }) => key));
  return chapters.map(({ paragraphs, ...chapter }) => ({
    ...chapter,
    minutes: Math.max(1, Math.round(wordsOf(paragraphs) / WORDS_PER_MINUTE)),
    readToday: done.has(readKey(chapter.id)),
    quizToday: done.has(quizKey(chapter.id)),
  }));
};

export const openChapter = async (id: string) => {
  const state = await requireAccount();
  const chapter = findChapter(id);
  state.openedAt[readKey(id)] ??= Date.now();
  write(state);
  return { ...chapter, audioParts: 1 };
};

/** Pays once a day for each chapter, and only after it was open long enough to be read. */
export const finishChapter = async (id: string) => {
  const state = await requireAccount();
  const needed = (wordsOf(findChapter(id).paragraphs) / SKIMMING_WORDS_PER_MINUTE) * 60;
  const openedAt = state.openedAt[readKey(id)] ?? Date.now();
  const secondsLeft = Math.ceil(needed - (Date.now() - openedAt) / 1000);
  if (secondsLeft > 0) {
    return { ok: false, secondsLeft } as const;
  }
  const earned = earn(state, {
    key: readKey(id),
    currency: "mind",
    amount: READING_REWARD,
    reason: "read",
  });
  return { ok: true, earned } as const;
};

const findQuiz = (id: string) => {
  const quiz = QUIZZES[id];
  if (!quiz) {
    throw new Error(`No quiz for ${id}`);
  }
  return quiz;
};

export const getQuiz = async (id: string) => {
  await requireAccount();
  return findQuiz(id).map(({ question, options }) => ({ question, options }));
};

export const answerQuiz = async (id: string, answers: ReadonlyArray<number>) => {
  const state = await requireAccount();
  const quiz = findQuiz(id);
  const correct = quiz.filter(({ answer }, index) => answer === answers[index]).length;
  const passed = correct >= QUIZ_PASS;
  return {
    correct,
    passed,
    earned: passed
      ? earn(state, { key: quizKey(id), currency: "mind", amount: READING_REWARD, reason: "quiz" })
      : 0,
    results: quiz.map(({ answer, why }) => ({ answer, why })),
  };
};

/** One short clip for every chapter, which says that it is a placeholder. */
export const chapterAudio = placeholderAudio;
