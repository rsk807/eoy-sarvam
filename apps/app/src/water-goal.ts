const LITERS_PER_KG = 0.033;
export const LITERS_PER_GLASS = 0.3;

/** How much to drink in a day, for a weight in kilograms. */
export const waterGoal = (weight: number) => {
  const liters = Math.min(4, Math.max(1.5, weight * LITERS_PER_KG)).toFixed(1);
  return { liters, glasses: Math.round(Number(liters) / LITERS_PER_GLASS) };
};
