import type { Currency, Me } from "@/me";

/** The lengths of a break that can be bought, in minutes. */
export const BREAKS = [5, 10] as const;
export type BreakMinutes = (typeof BREAKS)[number];
/** How many different coins each of them takes. The API has its own copy in economy.ts. */
export const KINDS: Record<BreakMinutes, number> = { 5: 2, 10: 3 };

const ALL: Array<Currency> = ["mind", "health", "strength", "charisma"];

type Wallet = Pick<Me, "balances" | "prices" | "priceMultiplier">;

/** What a break takes of this coin right now. Rounded up like in the API, because there are no half coins. */
export const priceOf = (me: Wallet, coin: Currency) => Math.ceil(me.prices[coin] * me.priceMultiplier);

export const canPayWith = (me: Wallet, coin: Currency) => me.balances[coin] >= priceOf(me, coin);

/** The coins for a break: first the ones to keep, and then the ones they have most of. Too few when they are short. */
export const pickCoins = (me: Wallet, minutes: BreakMinutes, keep: Array<Currency> = []) => {
  const breaksLeft = (coin: Currency) => me.balances[coin] / priceOf(me, coin);
  const others = ALL.filter((coin) => !keep.includes(coin)).sort((a, b) => breaksLeft(b) - breaksLeft(a));
  return [...keep, ...others].filter((coin) => canPayWith(me, coin)).slice(0, KINDS[minutes]);
};

/** The longest break they have the coins for. Undefined when there is none. */
export const longestBreak = (me: Wallet) =>
  BREAKS.findLast((minutes) => pickCoins(me, minutes).length === KINDS[minutes]);

/** 2 Mind + 1 Charisma. */
export const mixText = (parts: Array<{ amount: number; name: string }>) =>
  parts.map(({ amount, name }) => `${amount} ${name}`).join(" + ");
