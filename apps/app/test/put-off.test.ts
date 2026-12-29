import { expect, test } from "bun:test";

import { addPutOff, isStuck, keepOpen } from "@/put-off";

const TODAY = "2026-12-26";

test("putting a to-do off again counts up", () => {
  expect(addPutOff(addPutOff({ b: 1 }, "a"), "a")).toEqual({ b: 1, a: 2 });
});

test("only the 50 that were put off last are kept", () => {
  const many = Array.from({ length: 50 }, (_, index) => `todo-${index}`).reduce(addPutOff, {});
  const again = addPutOff(many, "todo-0");
  expect(Object.keys(again)).toHaveLength(50);
  const next = addPutOff(again, "new");
  expect(Object.keys(next)).toHaveLength(50);
  expect(next).toMatchObject({ "todo-0": 2, new: 1 });
  expect(next).not.toHaveProperty("todo-1");
});

test("what belongs to a closed to-do goes, and nothing changes when all are open", () => {
  const saved = { a: 1, b: 2 };
  expect(keepOpen(saved, ["b", "c"])).toEqual({ b: 2 });
  expect(keepOpen(saved, ["a", "b"])).toBe(saved);
});

test("late or twice put off is stuck, and a finished one never is", () => {
  expect(isStuck({ due: "2026-12-25", doneOn: null }, TODAY)).toBe(true);
  expect(isStuck({ due: TODAY, doneOn: null }, TODAY)).toBe(false);
  expect(isStuck({ due: TODAY, doneOn: null }, TODAY, 1)).toBe(false);
  expect(isStuck({ due: "2026-12-30", doneOn: null }, TODAY, 2)).toBe(true);
  expect(isStuck({ due: "2026-12-25", doneOn: TODAY }, TODAY, 5)).toBe(false);
});
