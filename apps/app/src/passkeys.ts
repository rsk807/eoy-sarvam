import { useMutation, useQueryClient } from "@tanstack/react-query";
import { requireOptionalNativeModule } from "expo";

import { api } from "@/api";
import { skipNextLock } from "@/app-lock";
import { FriendlyError } from "@/me";
import { useSession } from "@/session";

const loadPasskeys = async () => {
  // Loading the library without its native half is a crash that cannot be caught, so ask first.
  if (!requireOptionalNativeModule("ReactNativePasskeys")) {
    throw new FriendlyError((t) => t("passkeys.tooOld"));
  }
  const passkeys = await import("react-native-passkeys");
  if (!passkeys.isSupported()) {
    throw new FriendlyError((t) => t("passkeys.needsAndroid9"));
  }
  return passkeys;
};

const REASONS = [
  ["UserCancelled", "passkeys.cancelled"],
  ["NoCredentials", "passkeys.none"],
  ["NotConfigured", "passkeys.notConfigured"],
  ["NotSupported", "passkeys.notSupported"],
] as const;

const explain = (cause: unknown): never => {
  const text = cause instanceof Error ? cause.message : "";
  const reason = REASONS.find(([name]) => text.includes(name));
  throw new FriendlyError((t) => t(reason?.[1] ?? "passkeys.failed"), { cause });
};

/** The only problem that another name solves. */
export class UsernameTakenError extends FriendlyError {}

const refusal = (status: number) => {
  switch (status) {
    case 401:
      return new FriendlyError((t) => t("passkeys.refused"));
    case 409:
      return new UsernameTakenError((t) => t("passkeys.usernameTaken"));
    case 429:
      return new FriendlyError((t) => t("passkeys.slowDown"));
    default:
      return new Error(`Passkey request failed: ${status}`);
  }
};

const createAccount = async (username: string) => {
  const passkeys = await loadPasskeys();
  const started = await api["sign-up"].start.$post({ json: { username } });
  if (started.status !== 200) {
    throw refusal(started.status);
  }
  const { challengeId, options } = await started.json();
  const response = await passkeys.create(options).catch(explain);
  if (!response) {
    throw new FriendlyError((t) => t("passkeys.failed"));
  }
  const finished = await api["sign-up"].finish.$post({ json: { challengeId, response } });
  if (finished.status !== 201) {
    throw refusal(finished.status);
  }
  return (await finished.json()).token;
};

const openAccount = async () => {
  const passkeys = await loadPasskeys();
  const started = await api["sign-in"].start.$post();
  if (started.status !== 200) {
    throw refusal(started.status);
  }
  const { challengeId, options } = await started.json();
  const response = await passkeys.get(options).catch(explain);
  if (!response) {
    throw new FriendlyError((t) => t("passkeys.failed"));
  }
  const finished = await api["sign-in"].finish.$post({ json: { challengeId, response } });
  if (finished.status !== 200) {
    throw refusal(finished.status);
  }
  return (await finished.json()).token;
};

const useEnter = () => {
  const client = useQueryClient();
  return async (token: string) => {
    client.clear();
    // The passkey just asked for the fingerprint.
    skipNextLock();
    await useSession.getState().signIn(token);
  };
};

/** Creates the account and its passkey, then signs in. The layout then moves on to setup. */
export const useSignUp = () => {
  const enter = useEnter();
  return useMutation({ mutationFn: async (username: string) => enter(await createAccount(username)) });
};

/** Signs in with a passkey the phone already has. */
export const useSignIn = () => {
  const enter = useEnter();
  return useMutation({ mutationFn: async () => enter(await openAccount()) });
};

/** Ends the session on the server too. If that fails, this phone still forgets it, and it runs out by itself. */
export const signOut = async () => {
  const init: RequestInit & { timeout: number } = { timeout: 3000 };
  await api["sign-out"].$post({}, { init }).catch((error: unknown) => {
    console.warn("The server session was not ended:", error);
  });
  await useSession.getState().signOut();
};
