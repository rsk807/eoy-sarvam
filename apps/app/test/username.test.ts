import { expect, test } from "bun:test";

import { cleanUsername, isUsername, randomUsername } from "@/username";

test("takes away what a username cannot have", () => {
  expect(cleanUsername("@Sleepy Samosa")).toBe("sleepysamosa");
});

test("every idea is a username that can be used", () => {
  const ideas = Array.from({ length: 500 }, randomUsername);
  expect(ideas.filter((idea) => !isUsername(idea))).toEqual([]);
  expect(new Set(ideas).size).toBeGreaterThan(100);
});
