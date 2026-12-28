import { drainPendingIntercepts } from "expo-app-blocker";
import type { PendingIntercept } from "expo-app-blocker";
import { createMMKV } from "react-native-mmkv";
import { z } from "zod";
import { create } from "zustand";

import { APPS, useSettings } from "@/settings";
import { DAY_MS, dayInIndia } from "@/time";

/** This week and the two before it. */
const KEEP_MS = 21 * DAY_MS;
/** Locking while a blocked app is open can save a block that nobody tried. */
const AFTER_LOCK_MS = 3000;

const storage = createMMKV({ id: "tries" });
const triesSchema = z.array(
  z.object({
    /** The package name, or the name on the phone when we do not know the app. */
    app: z.string(),
    at: z.number(),
  }),
);
export type Try = z.infer<typeof triesSchema>[number];

type Marks = {
  /** When minutes were last added. The next block is that time running out. */
  breakAt: number | undefined;
  lockedAt: number | undefined;
};

/** The blocker does not say why it stopped an app, so the marks tell a try from a break that ran out. */
const sortBlocks = (blocks: Array<PendingIntercept>, { breakAt, lockedAt = -Infinity }: Marks) => {
  let open = breakAt;
  const tries: Array<Try> = [];
  for (const { appName, interceptedAt: at } of blocks) {
    if (open !== undefined && at >= open) {
      open = undefined;
    } else if (at < lockedAt || at >= lockedAt + AFTER_LOCK_MS) {
      const known = [...APPS, ...useSettings.getState().addedApps].find(
        ({ id, name }) => name === appName || id === appName,
      );
      // Android always gives a name. The type also covers iOS, which may not.
      tries.push({ app: known?.id ?? appName ?? "", at });
    }
  }
  return { tries, breakAt: open };
};

type Tries = {
  /** Oldest first. Kept on this phone and never sent anywhere. */
  tries: Array<Try>;
  /** Takes over what the blocker saved. It hands over each block only once, so nothing else may ask for them. */
  read: () => void;
  /** Call before minutes are added. */
  startBreak: () => void;
  /** Call before the apps are locked early. */
  endBreak: () => void;
  /** Keeps the marks, because time that is left still runs out after signing out. */
  reset: () => void;
};

export const useTries = create<Tries>((set, get) => {
  const keep = (tries: Array<Try>) => {
    storage.set("tries", JSON.stringify(tries));
    set({ tries });
  };
  const mark = (key: keyof Marks, at: number | undefined) => {
    if (at === undefined) {
      storage.remove(key);
    } else {
      storage.set(key, at);
    }
  };
  return {
    tries: triesSchema.parse(JSON.parse(storage.getString("tries") ?? "[]")),
    read: () => {
      const blocks = drainPendingIntercepts();
      const { tries } = get();
      const oldest = Date.now() - KEEP_MS;
      if (blocks.length === 0 && (tries[0]?.at ?? oldest) >= oldest) {
        return;
      }
      const sorted = sortBlocks(blocks, {
        breakAt: storage.getNumber("breakAt"),
        lockedAt: storage.getNumber("lockedAt"),
      });
      keep([...tries, ...sorted.tries].filter(({ at }) => at >= oldest));
      mark("breakAt", sorted.breakAt);
    },
    startBreak: () => {
      // What was saved before belongs to the break before this one.
      get().read();
      mark("breakAt", Date.now());
    },
    endBreak: () => {
      get().read();
      mark("breakAt", undefined);
      mark("lockedAt", Date.now());
    },
    reset: () => {
      get().read();
      keep([]);
    },
  };
});

/** How often each app was tried on one day in India, such as 2026-12-26. */
export const triesOn = (tries: Array<Try>, day: string) => {
  const counts = new Map<string, number>();
  for (const { app, at } of tries) {
    if (dayInIndia(at) === day) {
      counts.set(app, (counts.get(app) ?? 0) + 1);
    }
  }
  return counts;
};

export const countTriesBetween = (tries: Array<Try>, from: number, to: number) =>
  tries.filter(({ at }) => at >= from && at <= to).length;
