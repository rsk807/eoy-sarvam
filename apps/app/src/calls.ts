import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNowStrict, isToday } from "date-fns";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { PermissionsAndroid } from "react-native";
import { createMMKV } from "react-native-mmkv";

import { CALL_MINUTES } from "@/rewards";
import type { FamilyMember } from "@/settings";

// Everything here stays on the phone. Nothing about a call may be sent to the API.

const HISTORY_DAYS = 90;
const DAY_MS = 24 * 60 * 60_000;
const OUTGOING = ["OUTGOING", "WIFI_OUTGOING"];

const storage = createMMKV({ id: "calls" });
const CLAIMED = "claimed-until";

/** The same number can be saved as 098450 14821 and dialled as +91 98450 14821. */
const sameNumber = (phone: string) =>
  parsePhoneNumberFromString(phone, "IN")?.number ?? phone.replaceAll(/\D/g, "");

export type FamilyCall = { member: FamilyMember; at: number; seconds: number };

export type CallHistory = {
  /** How long ago each person was last called, by contact id. */
  lastCalled: Record<string, string>;
  /** The newest call to family today. */
  latest: FamilyCall | undefined;
  /** The oldest call today that was long enough and has not been claimed. */
  claimable: FamilyCall | undefined;
};

export const mayReadCalls = () => PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALL_LOG);

/** Resolves to "never" when Android will not show the question again. */
export const askToReadCalls = async () => {
  const answer = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CALL_LOG);
  return answer === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? "never" : answer;
};

export const readFamilyCalls = async (family: Array<FamilyMember>): Promise<CallHistory> => {
  // Loaded here because the library throws on import in a build without it, which would close the app.
  const { default: CallLogs } = await import("react-native-call-log");
  const minTimestamp = Date.now() - HISTORY_DAYS * DAY_MS;
  const history = await CallLogs.load(-1, { types: OUTGOING, minTimestamp });
  const members = new Map(family.map((member) => [sameNumber(member.phone), member]));
  const calls = history
    .flatMap(({ phoneNumber, timestamp, duration }): Array<FamilyCall> => {
      const member = members.get(sameNumber(phoneNumber));
      return member && duration > 0 ? [{ member, at: Number(timestamp), seconds: duration }] : [];
    })
    .toSorted((a, b) => b.at - a.at);

  const lastCalled: Record<string, string> = {};
  for (const { member, at } of calls) {
    lastCalled[member.id] ??= formatDistanceToNowStrict(at, { addSuffix: true });
  }
  const today = calls.filter(({ at }) => isToday(at));
  const claimedUntil = storage.getNumber(CLAIMED) ?? 0;
  return {
    lastCalled,
    latest: today[0],
    claimable: today.findLast(({ at, seconds }) => at > claimedUntil && seconds >= CALL_MINUTES * 60),
  };
};

/** Finds when each person was last called, by contact id. Never asks for the permission. */
export const useLastCalled = (family: Array<FamilyMember>) =>
  useQuery({
    queryKey: ["last-called", family],
    queryFn: async () => ((await mayReadCalls()) ? (await readFamilyCalls(family)).lastCalled : {}),
    retry: false,
  }).data;

export const forgetClaims = () => storage.clearAll();

/** A call can only be claimed once. */
export const markClaimed = ({ at }: FamilyCall) => {
  storage.set(CLAIMED, at);
};
