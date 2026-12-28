const LITERS_PER_KG = 0.033;
/** Until they fill in their weight. */
const DEFAULT_LITERS = 2.4;
export const MAX_LITERS = 4;

/** Until they say how big their glass is. */
export const DEFAULT_GLASS_ML = 300;
export const GLASS_SIZES = [200, 250, 300, 500] as const;
export const GLASS_LIMITS = { min: 100, max: 1000 };

/** How much to drink in a day, for a weight in kilograms and a glass in millilitres. */
export const waterGoal = (weight: number | undefined, glassMl = DEFAULT_GLASS_ML) => {
  const liters = (
    weight === undefined ? DEFAULT_LITERS : Math.min(MAX_LITERS, Math.max(1.5, weight * LITERS_PER_KG))
  ).toFixed(1);
  return { liters, glasses: Math.round((Number(liters) * 1000) / glassMl) };
};
