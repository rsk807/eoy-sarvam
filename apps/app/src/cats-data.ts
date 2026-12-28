import { QueryClient } from "@tanstack/react-query";

import type { Daily } from "@/daily";
import type { Friends } from "@/friends";
import type { Me } from "@/me";
import type { Ranks } from "@/ranks";
import {
  CALL_REWARD,
  CALLS_DAILY,
  GYM_MINUTES,
  GYM_REWARD,
  READING_REWARD,
  TODOS_DAILY,
  TODO_LATE_REWARD,
  TODO_REWARD,
  WATER_CAP,
  WATER_WAIT_MINUTES,
  WORKING_MULTIPLIER,
} from "@/rewards";
import type { GymStatus } from "@/settings";
import { DAY_MS, dayInIndia } from "@/time";
import type { Todos } from "@/todos";

const daysAgo = (days: number) => dayInIndia(Date.now() - days * DAY_MS);

/** A good day in the life of the cat. */
export const catsDay = (working: boolean): Me => ({
  username: "dopify",
  balances: { mind: 6, health: 5, strength: 4, charisma: 2 },
  prices: { mind: 2, health: 2, strength: 1, charisma: 1 },
  priceMultiplier: 1,
  rewardMultiplier: working ? WORKING_MULTIPLIER : 1,
  sharing: true,
  water: { glasses: 5, cap: WATER_CAP, wait: { seconds: WATER_WAIT_MINUTES * 60, left: 0 } },
  calls: { reward: CALL_REWARD, paid: 1, limit: CALLS_DAILY },
  streak: 12,
  activeDays: [0, 1, 2, 3, 4, 5].map(daysAgo),
  today: daysAgo(0),
  recent: [],
  agent: { working, laptop: working ? "MacBook" : null, since: null, secondsToday: 42 * 60 },
  recap: null,
  emergencyPass: true,
  laptops: [{ id: "cat", name: "MacBook" }],
});

const catsTodos = (title: string, proof: string): Todos => ({
  today: daysAgo(0),
  lastDue: daysAgo(-30),
  rewards: { onTime: TODO_REWARD, late: TODO_LATE_REWARD },
  paid: { used: 1, limit: TODOS_DAILY },
  todos: [
    { title, id: "plants", doneOn: null },
    { title, id: "done", doneOn: daysAgo(0) },
  ].map((todo) => ({ ...todo, proof, currency: "health", due: daysAgo(0), reward: TODO_REWARD })),
});

const catsDaily = (): Daily => ({
  day: daysAgo(0),
  tasks: [
    { id: "water", target: 4, done: 4 },
    { id: "read", target: 1, done: 1 },
    { id: "gym", target: 1, done: 0 },
  ],
  bonus: { currency: "mind", coins: 2, paid: false },
  rewards: { read: READING_REWARD, quiz: READING_REWARD, gym: GYM_REWARD, call: CALL_REWARD },
  maths: { pass: 8, problems: 10 },
});

const catsFriends = (): Friends => ({
  sharing: true,
  friends: [
    { username: "whiskers", streak: 9, muted: false, challengesLeft: 2, sent: null },
    { username: "mittens", streak: 4, muted: false, challengesLeft: 2, sent: null },
  ],
  requests: [],
  asked: [],
});

const catsRanks = (): Ranks => {
  const you = { username: "dopify", points: 214, streak: 12, strongest: "mind", rank: 1 } as const;
  return {
    players: [
      you,
      { username: "whiskers", points: 180, streak: 9, strongest: "health", rank: 2 },
      { username: "mittens", points: 96, streak: 4, strongest: "charisma", rank: 3 },
    ],
    you,
  };
};

const catsGym: GymStatus = {
  reward: GYM_REWARD,
  minMinutes: GYM_MINUTES,
  maxMinutes: 240,
  paidOn: null,
  session: null,
};

/** Everything the tour shows. It never asks the server or the phone, and nothing of it is saved. */
export const createCatsData = (todo: string, proof: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false, gcTime: Infinity } } });
  client.setQueryData<Me>(["me"], catsDay(false));
  client.setQueryData<Todos>(["todos"], catsTodos(todo, proof));
  client.setQueryData<Daily>(["me", "daily"], catsDaily());
  client.setQueryData<Friends>(["friends"], catsFriends());
  client.setQueryData<Ranks>(["ranks", "score"], catsRanks());
  client.setQueryData<GymStatus>(["gym"], catsGym);
  return client;
};
