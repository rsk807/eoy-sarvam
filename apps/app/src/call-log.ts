import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState, PermissionsAndroid } from "react-native";
import CallLogs, { CallType } from "react-native-call-log";

import { claimCalls, earnedBy, sendCalls } from "@/claims";
import { familyCalls, isLongEnough } from "@/family-calls";
import type { FamilyCall } from "@/family-calls";
import { FriendlyError } from "@/me";
import { useSettings } from "@/settings";
import type { FamilyMember } from "@/settings";
import { DAY_MS } from "@/time";

const PERMISSION = ["call-log-permission"];
const { READ_CALL_LOG } = PermissionsAndroid.PERMISSIONS;
/** Missed, refused and blocked calls are not among them. */
const ANSWERED = [CallType.INCOMING, CallType.OUTGOING, CallType.WIFI_INCOMING, CallType.WIFI_OUTGOING];
/** Android can take a few seconds to write a call down after it ends. */
const LOOKS = 5;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export const useCallPermission = () => {
  const client = useQueryClient();
  const { data: granted } = useQuery({
    queryKey: PERMISSION,
    queryFn: () => PermissionsAndroid.check(READ_CALL_LOG),
    networkMode: "always",
  });
  // It can be allowed or taken away in Android settings.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void client.invalidateQueries({ queryKey: PERMISSION });
      }
    });
    return () => subscription.remove();
  }, [client]);
  const ask = async () => {
    const answer = await PermissionsAndroid.request(READ_CALL_LOG);
    client.setQueryData(PERMISSION, answer === "granted");
    return answer;
  };
  return { granted, ask };
};

const readCalls = async (family: Array<FamilyMember>) => {
  const now = Date.now();
  // From yesterday, because a call that ended today may have started before midnight.
  const log = await CallLogs.load(-1, { minTimestamp: now - 2 * DAY_MS, types: ANSWERED }).catch(
    (error: unknown) => {
      throw new FriendlyError((t) => t("calls.logFailed"), { cause: error });
    },
  );
  return familyCalls(log, family, now);
};

export type Checked = {
  /** Every call with the family today. */
  calls: Array<FamilyCall>;
  /** The latest call that had not been claimed before, and what all the new ones paid. */
  counted: { call: FamilyCall; earned: number | undefined } | undefined;
  /** The latest call since the user pressed Call. */
  latest: FamilyCall | undefined;
};

/** Looks for calls and claims the long ones. Takes the moment the user pressed Call, and then waits for that call. */
export const useCheckCalls = (onChecked: (checked: Checked, calledAt: number | undefined) => void) => {
  const client = useQueryClient();
  const { family } = useSettings();
  return useMutation({
    // Reading the call log also works offline.
    networkMode: "always",
    mutationFn: async (calledAt: number | undefined): Promise<Checked> => {
      const isLatest = ({ startedAt }: FamilyCall) => calledAt !== undefined && startedAt >= calledAt;
      let calls = await readCalls(family);
      for (let look = 0; look < LOOKS && calledAt !== undefined && !calls.some(isLatest); look += 1) {
        await sleep(1000);
        calls = await readCalls(family);
      }
      const fresh = claimCalls(calls.filter(isLongEnough));
      // What could not be sent stays saved, and goes out the next time.
      const sent = await sendCalls().catch(() => 0);
      if (sent > 0) {
        await Promise.all(["me", "ranks"].map((key) => client.invalidateQueries({ queryKey: [key] })));
      }
      const call = fresh.at(-1);
      return {
        calls,
        counted: call && { call, earned: earnedBy(fresh) },
        latest: calls.findLast(isLatest),
      };
    },
    onSuccess: onChecked,
  });
};
