import { describe, expect, test } from "bun:test";

import { canPayWith, longestBreak, mixText, pickCoins, priceOf } from "@/break-price";

const wallet = (mind: number, health: number, strength: number, charisma: number, priceMultiplier = 1) => ({
  balances: { mind, health, strength, charisma },
  prices: { mind: 2, health: 2, strength: 1, charisma: 1 },
  priceMultiplier,
});

describe("the coins for a break", () => {
  test("are the ones they have most of, and never the same one twice", () => {
    expect(pickCoins(wallet(9, 4, 1, 1), 5)).toEqual(["mind", "health"]);
    expect(pickCoins(wallet(9, 4, 1, 1), 10)).toEqual(["mind", "health", "strength"]);
    expect(pickCoins(wallet(2, 2, 5, 0), 5)).toEqual(["strength", "mind"]);
  });

  test("keep what they chose, unless it became too expensive", () => {
    expect(pickCoins(wallet(9, 4, 1, 1), 5, ["charisma", "strength"])).toEqual(["charisma", "strength"]);
    expect(pickCoins(wallet(9, 4, 1, 1), 10, ["charisma", "strength"])).toEqual([
      "charisma",
      "strength",
      "mind",
    ]);
    expect(pickCoins(wallet(9, 4, 0, 0), 5, ["charisma", "strength"])).toEqual(["mind", "health"]);
  });

  test("a lot of one kind buys nothing", () => {
    expect(longestBreak(wallet(50, 1, 0, 0))).toBeUndefined();
    expect(longestBreak(wallet(50, 2, 0, 0))).toBe(5);
    expect(longestBreak(wallet(50, 2, 0, 1))).toBe(10);
  });

  test("cost half while the agent works, but never less than one coin", () => {
    expect(canPayWith(wallet(1, 0, 0, 0), "mind")).toBe(false);
    expect(canPayWith(wallet(1, 0, 0, 0, 0.5), "mind")).toBe(true);
    expect(priceOf(wallet(0, 0, 0, 0, 0.5), "strength")).toBe(1);
  });

  test("are written with a plus between them", () => {
    expect(
      mixText([
        { amount: 2, name: "Mind" },
        { amount: 1, name: "Charisma" },
      ]),
    ).toBe("2 Mind + 1 Charisma");
  });
});
