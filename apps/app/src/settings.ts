import { createMMKV } from "react-native-mmkv";
import { create } from "zustand";

export const APPS = [
  { id: "com.instagram.android", name: "Instagram", icon: "instagram", color: "#D62976" },
  { id: "com.google.android.youtube", name: "YouTube", icon: "youtube", color: "#DC2626" },
  { id: "com.snapchat.android", name: "Snapchat", icon: "snapchat", color: "#EAB308" },
] as const;

const storage = createMMKV({ id: "settings" });
const ONBOARDED = "onboarded";
const UNGUARDED = "unguarded";
const PENDING_UNLOCK = "pending-unlock";

const readUnguarded = () => (storage.getString(UNGUARDED) ?? "").split(",").filter(Boolean);

type Settings = {
  onboarded: boolean;
  /** The apps the user switched off. Storing these keeps new apps guarded by default. */
  unguarded: Array<string>;
  finishOnboarding: () => void;
  setGuarded: (id: string, guarded: boolean) => void;
  reset: () => void;
};

export const useSettings = create<Settings>((set, get) => ({
  onboarded: storage.getBoolean(ONBOARDED) ?? false,
  unguarded: readUnguarded(),
  finishOnboarding: () => {
    storage.set(ONBOARDED, true);
    set({ onboarded: true });
  },
  setGuarded: (id, guarded) => {
    const others = get().unguarded.filter((app) => app !== id);
    const unguarded = guarded ? others : [...others, id];
    storage.set(UNGUARDED, unguarded.join(","));
    set({ unguarded });
  },
  reset: () => {
    storage.clearAll();
    set({ onboarded: false, unguarded: [] });
  },
}));

/** Remembers a purchase until its minutes are on the phone, so a crash cannot swallow the coins. */
export const pendingUnlock = {
  get: () => storage.getString(PENDING_UNLOCK),
  set: (key: string) => {
    storage.set(PENDING_UNLOCK, key);
  },
  clear: () => {
    storage.remove(PENDING_UNLOCK);
  },
};
