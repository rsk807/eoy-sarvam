import { and, eq } from "drizzle-orm";

import type { Database } from "./db";
import { ledger } from "./db/schema";
import { CLOTHES, CURRENCIES, dayOf, isClothes } from "./economy";
import type { ClothesId } from "./economy";
import { getBalances, lockUser } from "./wallet";

export const CLOTHES_LIST = Object.entries(CLOTHES).flatMap(([id, item]) =>
  isClothes(id) ? [{ id, ...item }] : [],
);

const PREFIX = "clothes:";

/** What they bought for the cat. Paying for it is what makes it theirs, so the coin history is the only record. */
export const getClothes = async (db: Database, userId: string) => {
  const rows = await db
    .select({ key: ledger.key })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), eq(ledger.reason, "clothes")));
  return rows.map(({ key }) => key.slice(PREFIX.length)).filter(isClothes);
};

type BuyInput = {
  ids: Array<ClothesId>;
  /** All coins together. */
  expectedCost: number;
};

/** What they own already is left out, so asking again after a lost answer costs nothing. */
export const buyClothes = (db: Database, userId: string, { ids, expectedCost }: BuyInput, now: Date) =>
  db.transaction(async (tx) => {
    // One purchase at a time for each user, so two taps cannot spend the same coins.
    await lockUser(tx, userId);
    const owned = await getClothes(tx, userId);
    const bought = CLOTHES_LIST.filter(({ id }) => ids.includes(id) && !owned.includes(id));
    if (bought.length === 0) {
      return { ok: true, owned } as const;
    }
    if (bought.reduce((sum, { price }) => sum + price, 0) !== expectedCost) {
      return { ok: false, error: "price_changed" } as const;
    }
    const balances = await getBalances(tx, userId);
    const short = CURRENCIES.some(
      (coin) =>
        balances[coin] <
        bought.reduce((sum, { currency, price }) => (currency === coin ? sum + price : sum), 0),
    );
    if (short) {
      return { ok: false, error: "not_enough_coins" } as const;
    }
    await tx.insert(ledger).values(
      bought.map(({ id, currency, price }) => ({
        userId,
        currency,
        amount: -price,
        reason: "clothes" as const,
        key: `${PREFIX}${id}`,
        day: dayOf(now),
        createdAt: now,
      })),
    );
    return { ok: true, owned: [...owned, ...bought.map(({ id }) => id)] } as const;
  });
