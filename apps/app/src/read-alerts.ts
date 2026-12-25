import { createMMKV } from "react-native-mmkv";
import { z } from "zod";
import { create } from "zustand";

const storage = createMMKV({ id: "read-alerts" });
const READ = "read";
/** Old keys are never shown again, so only the latest are kept. */
const KEPT = 20;

type ReadAlerts = {
  read: Array<string>;
  markRead: (keys: ReadonlyArray<string>) => void;
  reset: () => void;
};

/** Which updates in the notification center the user has seen. */
export const useReadAlerts = create<ReadAlerts>((set, get) => ({
  read: z.array(z.string()).parse(JSON.parse(storage.getString(READ) ?? "[]")),
  markRead: (keys) => {
    const read = [...new Set([...get().read, ...keys])].slice(-KEPT);
    storage.set(READ, JSON.stringify(read));
    set({ read });
  },
  reset: () => {
    storage.clearAll();
    set({ read: [] });
  },
}));
