import type { MathsLevel } from "./economy";
import { MATHS_PROBLEMS } from "./economy";

export type Problem = { text: string; answer: number };

/** A whole number from `low` to `high`, both included. */
const between = (low: number, high: number) => low + Math.floor(Math.random() * (high - low + 1));

const add = (a: number, b: number): Problem => ({ text: `${a} + ${b}`, answer: a + b });
const subtract = (a: number, b: number): Problem => ({ text: `${a} − ${b}`, answer: a - b });
const multiply = (a: number, b: number): Problem => ({ text: `${a} × ${b}`, answer: a * b });
/** Starts from the answer, so there is never a remainder. */
const divide = (answer: number, by: number): Problem => ({ text: `${answer * by} ÷ ${by}`, answer });

const addUpTo = (smallest: number, total: number) => {
  const a = between(smallest, total - smallest);
  return add(a, between(smallest, total - a));
};
const subtractFrom = (smallest: number, largest: number) => {
  const a = between(smallest * 2, largest);
  return subtract(a, between(smallest, a - smallest));
};
const twoSteps = () => {
  const { text, answer } = multiply(between(11, 29), between(3, 9));
  const step = between(11, 32);
  return Math.random() < 0.5
    ? { text: `${text} + ${step}`, answer: answer + step }
    : { text: `${text} − ${step}`, answer: answer - step };
};

const KINDS: Record<MathsLevel, Array<() => Problem>> = {
  easy: [() => addUpTo(3, 100), () => subtractFrom(3, 100)],
  medium: [
    () => multiply(between(11, 99), between(3, 9)),
    () => divide(between(4, 20), between(3, 9)),
    () => addUpTo(100, 999),
    () => subtractFrom(100, 999),
  ],
  hard: [
    () => multiply(between(11, 49), between(11, 29)),
    () => divide(between(11, 40), between(11, 25)),
    twoSteps,
  ],
};

/** Takes turns between the kinds of a level, so every round is about as hard. No problem comes twice. */
export const createProblems = (level: MathsLevel) => {
  const kinds = KINDS[level];
  const problems = new Map<string, Problem>();
  while (problems.size < MATHS_PROBLEMS) {
    const problem = kinds[problems.size % kinds.length]?.();
    if (problem) {
      problems.set(problem.text, problem);
    }
  }
  return [...problems.values()];
};
