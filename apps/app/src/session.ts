import { deleteItemAsync, getItemAsync, setItemAsync } from "expo-secure-store";
import { create } from "zustand";

const TOKEN_KEY = "session-token";

type Session = {
  status: "loading" | "signedOut" | "signedIn";
  token: string | undefined;
  restore: () => Promise<void>;
  signIn: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
};

export const useSession = create<Session>((set) => ({
  status: "loading",
  token: undefined,
  restore: async () => {
    const token = await getItemAsync(TOKEN_KEY).catch(() => null);
    set(token ? { status: "signedIn", token } : { status: "signedOut", token: undefined });
  },
  signIn: async (token) => {
    await setItemAsync(TOKEN_KEY, token);
    set({ status: "signedIn", token });
  },
  signOut: async () => {
    await deleteItemAsync(TOKEN_KEY);
    set({ status: "signedOut", token: undefined });
  },
}));
