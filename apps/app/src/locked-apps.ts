import { useQuery } from "@tanstack/react-query";
import { getInstalledApps, setBlockedApps } from "expo-app-blocker";

import { APPS, useSettings } from "@/settings";
import type { AddedApp } from "@/settings";
import { DAY_MS, dayInIndia } from "@/time";

export type PhoneApp = Pick<AddedApp, "id" | "name" | "icon">;

/**
 * Never offered. These are needed for calls, messages and alarms, and to use the phone at all. Without the settings
 * nobody could turn the blocker off again.
 */
const NEVER =
  /dialer|incallui|contacts|messaging|\.mms|deskclock|alarmclock|clockpackage|\.settings$|emergency|launcher|com\.playcosi\./;

/** The apps that most people lose time in. The first ones are offered first. */
const OFTEN_LOCKED = [
  "com.facebook.katana",
  "com.twitter.android",
  "com.reddit.frontpage",
  "com.instagram.barcelona",
  "com.netflix.mediaclient",
  "in.startv.hotstar",
  "in.mohalla.video",
  "com.eterno.shortvideos",
  "in.mohalla.sharechat",
  "com.pubg.imobile",
  "com.dts.freefiremax",
  "com.supercell.clashofclans",
  "com.king.candycrushsaga",
  "com.ludo.king",
  "com.chess",
  "com.discord",
  "com.pinterest",
  "tv.twitch.android.app",
  "com.amazon.avod.thirdpartyclient",
  "org.telegram.messenger",
  "com.whatsapp",
  "com.android.chrome",
];

export const canLock = (id: string) => !NEVER.test(id) && !APPS.some((app) => app.id === id);

/** Leaves out the ones that they took off before today. */
export const stillLocked = (added: ReadonlyArray<AddedApp>, today: string) =>
  added.filter(({ freeFrom }) => freeFrom === undefined || today < freeFrom);

export const oftenLocked = (apps: ReadonlyArray<PhoneApp>) =>
  OFTEN_LOCKED.flatMap((id) => apps.find((app) => app.id === id) ?? []);

/** Tells the blocker which apps to stop. Call when the app opens too, because one can be free since midnight. */
export const syncApps = () => {
  const { addedApps, setAddedApps } = useSettings.getState();
  const locked = stillLocked(addedApps, dayInIndia(Date.now()));
  if (locked.length < addedApps.length) {
    setAddedApps(locked);
  }
  setBlockedApps([...APPS, ...locked].map(({ id }) => id));
};

const change = (update: (added: Array<AddedApp>) => Array<AddedApp>) => {
  const { addedApps, setAddedApps } = useSettings.getState();
  setAddedApps(update(addedApps));
  syncApps();
};

export const lockApp = ({ id, name, icon }: PhoneApp) =>
  change((added) => [{ id, name, icon }, ...added.filter((app) => app.id !== id)]);

/** Only for an app that was locked a moment ago. */
export const undoLock = (id: string) => change((added) => added.filter((app) => app.id !== id));

/** It stays locked for the rest of the day, so nobody can take it off just to open it. */
export const freeTomorrow = (id: string) =>
  change((added) =>
    added.map((app) => (app.id === id ? { ...app, freeFrom: dayInIndia(Date.now() + DAY_MS) } : app)),
  );

export const keepLocked = (id: string) =>
  change((added) => added.map((app) => (app.id === id ? { ...app, freeFrom: undefined } : app)));

/** Every app that is locked. The ones they added last come first. */
export const useLockedApps = (): Array<AddedApp> => [
  ...useSettings((settings) => settings.addedApps),
  ...APPS,
];

/** The apps on this phone that can be locked, by name. The list never leaves the phone. */
export const usePhoneApps = () =>
  useQuery({
    queryKey: ["phone-apps"],
    queryFn: async () => {
      const apps = await getInstalledApps();
      return apps.flatMap(({ packageName: id, name, iconBase64 }): Array<PhoneApp> =>
        canLock(id) ? [{ id, name, icon: iconBase64 ?? undefined }] : [],
      );
    },
    networkMode: "always",
    // Reading every icon takes the phone a moment.
    staleTime: 10 * 60_000,
  });
