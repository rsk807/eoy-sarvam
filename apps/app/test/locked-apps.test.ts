import { beforeEach, expect, mock, setSystemTime, test } from "bun:test";

let blocked: Array<string> = [];

await mock.module("react-native-mmkv", () => ({
  createMMKV: () => ({
    getString: () => undefined,
    getNumber: () => undefined,
    getBoolean: () => undefined,
    set: () => undefined,
    remove: () => undefined,
  }),
}));
await mock.module("expo-localization", () => ({ getLocales: () => [] }));
await mock.module("expo-app-blocker", () => ({
  getInstalledApps: () => Promise.resolve([]),
  setBlockedApps: (ids: Array<string>) => {
    blocked = ids;
  },
}));
const { canLock, freeTomorrow, keepLocked, lockApp, oftenLocked, syncApps, undoLock } =
  await import("@/locked-apps");
const { APPS, useSettings } = await import("@/settings");

const ALWAYS = APPS.map(({ id }) => id);
const REDDIT = { id: "com.reddit.frontpage", name: "Reddit" };
const goTo = (time: string) => setSystemTime(new Date(`${time}+05:30`));

beforeEach(() => {
  goTo("2026-12-28T22:00:00");
  useSettings.getState().setAddedApps([]);
  syncApps();
});

test("an added app is blocked next to the three that always are", () => {
  lockApp(REDDIT);
  lockApp(REDDIT);
  expect(blocked).toEqual([...ALWAYS, REDDIT.id]);
  undoLock(REDDIT.id);
  expect(blocked).toEqual(ALWAYS);
});

test("an app that is taken off stays blocked until midnight in India", () => {
  lockApp(REDDIT);
  freeTomorrow(REDDIT.id);
  goTo("2026-12-28T23:59:00");
  syncApps();
  expect(blocked).toContain(REDDIT.id);
  goTo("2026-12-29T00:00:00");
  syncApps();
  expect(blocked).toEqual(ALWAYS);
  expect(useSettings.getState().addedApps).toEqual([]);
});

test("an app can be kept after all", () => {
  lockApp(REDDIT);
  freeTomorrow(REDDIT.id);
  keepLocked(REDDIT.id);
  goTo("2026-12-30T12:00:00");
  syncApps();
  expect(blocked).toContain(REDDIT.id);
});

test("calls, messages, alarms and settings are never offered", () => {
  const needed = [
    "com.google.android.dialer",
    "com.samsung.android.dialer",
    "com.google.android.contacts",
    "com.google.android.apps.messaging",
    "com.oneplus.mms",
    "com.google.android.deskclock",
    "com.sec.android.app.clockpackage",
    "com.android.settings",
    "com.playcosi.stopprocrastinating",
  ];
  expect(needed.filter(canLock)).toEqual([]);
  expect(["com.facebook.orca", "com.whatsapp", REDDIT.id].every(canLock)).toBe(true);
});

test("suggests only apps that are on the phone, the usual ones first", () => {
  const facebook = { id: "com.facebook.katana", name: "Facebook" };
  const notes = { id: "com.example.notes", name: "Notes" };
  expect(oftenLocked([notes, REDDIT, facebook])).toEqual([facebook, REDDIT]);
});
