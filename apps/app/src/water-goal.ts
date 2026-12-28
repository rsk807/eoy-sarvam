const LITERS_PER_KG = 0.033;
/** Until they fill in their weight. */
const DEFAULT_LITERS = 2.4;
/** For a goal they choose themselves. */
export const LITER_LIMITS = { min: 1, max: 4 };
const LITER_STEPS = 10;

/** Until they say how big their glass is. */
export const DEFAULT_GLASS_ML = 300;
export const GLASS_SIZES = [200, 250, 300, 500] as const;
export const GLASS_LIMITS = { min: 100, max: 1000 };

const roundLiters = (liters: number) => Math.round(liters * LITER_STEPS) / LITER_STEPS;

/** What suits a weight in kilograms. */
export const suggestLiters = (weight: number | undefined) =>
  roundLiters(
    weight === undefined ? DEFAULT_LITERS : Math.min(LITER_LIMITS.max, Math.max(1.5, weight * LITERS_PER_KG)),
  );

/** One step of 0.1 litres up or down, within the limits. */
export const stepLiters = (liters: number, by: 1 | -1) =>
  Math.min(LITER_LIMITS.max, Math.max(LITER_LIMITS.min, roundLiters(liters + by / LITER_STEPS)));

/** How much to drink in a day with a glass in millilitres. The litres come from the weight until they choose some. */
export const waterGoal = (weight: number | undefined, glassMl = DEFAULT_GLASS_ML, chosenLiters?: number) => {
  const liters = chosenLiters ?? suggestLiters(weight);
  return { liters: liters.toFixed(1), glasses: Math.max(1, Math.round((liters * 1000) / glassMl)) };
};
