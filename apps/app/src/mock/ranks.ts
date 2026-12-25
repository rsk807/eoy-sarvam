// The API has no leaderboard yet. Replace this with an API route that returns the top users and the user's place.

import type { Currency } from "@/me";

export const RANKS: Array<{ name: string; points: number; week: number; streak: number; best: Currency }> = [
  { name: "priya_ai", points: 1480, week: 340, streak: 14, best: "strength" },
  { name: "rohan_rs", points: 1210, week: 295, streak: 11, best: "mind" },
  { name: "neha_dev", points: 990, week: 250, streak: 9, best: "health" },
  { name: "kabir_v", points: 860, week: 215, streak: 8, best: "mind" },
  { name: "ananya_ml", points: 795, week: 190, streak: 7, best: "strength" },
  { name: "siddharth_k", points: 710, week: 170, streak: 7, best: "health" },
  { name: "tara_sys", points: 640, week: 150, streak: 6, best: "charisma" },
  { name: "vikram_r", points: 590, week: 130, streak: 5, best: "mind" },
];

export const OWN_RANK = { place: 14, points: 420, week: 95 };
