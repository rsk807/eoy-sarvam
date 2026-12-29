import { expect, mock, spyOn, test } from "bun:test";

const saved = new Map<string, string | number>([
  ["todo-deferrals", "{broken"],
  ["todo-nudges", JSON.stringify({ a: "soon" })],
  ["caught", JSON.stringify({ day: 5 })],
]);
await mock.module("react-native-mmkv", () => ({
  createMMKV: () => ({
    getString: (key: string) => saved.get(key),
    getNumber: (key: string) => saved.get(key),
    getBoolean: () => undefined,
    set: (key: string, value: string | number) => saved.set(key, value),
    remove: (key: string) => saved.delete(key),
    clearAll: () => saved.clear(),
  }),
}));
await mock.module("expo-localization", () => ({ getLocales: () => [] }));

const errors = spyOn(console, "error").mockImplementation(() => undefined);
const { useSettings } = await import("@/settings");
const now = () => useSettings.getState();

test("damaged values are dropped and the app still opens", () => {
  expect(now()).toMatchObject({ todoDeferrals: {}, todoNudges: {}, caught: undefined });
  expect(errors).toHaveBeenCalledTimes(3);
  expect(saved.has("todo-deferrals")).toBe(false);
});

test("put off to-dos and reminders last until the to-do is closed", () => {
  now().putOffTodo("a");
  now().putOffTodo("b");
  now().setTodoNudge("a", 5);
  now().keepTodos(["b"]);
  expect(now()).toMatchObject({ todoDeferrals: { b: 1 }, todoNudges: {} });
  expect(saved.get("todo-deferrals")).toBe(JSON.stringify({ b: 1 }));
});

test("signing out clears all of it", () => {
  now().setLastCheckInAt(1000);
  now().catchTry(1000);
  now().reset();
  expect(now()).toMatchObject({ todoDeferrals: {}, todoNudges: {} });
  expect(now().lastCheckInAt).toBeUndefined();
  expect(now().caught).toBeUndefined();
  expect(saved.has("last-check-in")).toBe(false);
});
