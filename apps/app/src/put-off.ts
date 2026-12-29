import type { Todo } from "@/todos";

/** So the saved list stays small. */
const MOST = 50;
const OFTEN = 2;

/** How often each to-do was put off, by its id. The one that was put off last is at the end. */
export type PutOffs = Record<string, number>;

export const addPutOff = (putOffs: PutOffs, id: string): PutOffs => {
  const { [id]: before = 0, ...others } = putOffs;
  return Object.fromEntries([...Object.entries(others), [id, before + 1] as const].slice(-MOST));
};

/** Only what belongs to a to-do that is still open. The same object when that is everything. */
export const keepOpen = (saved: Record<string, number>, openIds: Array<string>) => {
  const kept = Object.entries(saved).filter(([id]) => openIds.includes(id));
  return kept.length === Object.keys(saved).length ? saved : Object.fromEntries(kept);
};

/** Late, or put off more than once. */
export const isStuck = ({ due, doneOn }: Pick<Todo, "due" | "doneOn">, today: string, putOffs = 0) =>
  doneOn === null && (due < today || putOffs >= OFTEN);
