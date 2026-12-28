import { parsePhoneNumberFromString } from "libphonenumber-js";
import type { CallLog } from "react-native-call-log";

import { CALL_MINUTES } from "@/rewards";
import type { FamilyMember } from "@/settings";
import { dayInIndia } from "@/time";

type LoggedCall = Pick<CallLog, "id" | "phoneNumber" | "timestamp" | "duration">;
export type FamilyCall = {
  /** From the call log. */
  id: string;
  person: FamilyMember;
  seconds: number;
  startedAt: number;
  endedAt: number;
};

const numberOf = (phone: string) => parsePhoneNumberFromString(phone, "IN")?.number;

/** Answered calls with the family that ended today, oldest first. */
export const familyCalls = (log: Array<LoggedCall>, family: Array<FamilyMember>, now: number) => {
  const people = new Map<string, FamilyMember>();
  for (const person of family) {
    const number = numberOf(person.phone);
    if (number) {
      people.set(number, person);
    }
  }
  return log
    .flatMap(({ id, phoneNumber, timestamp, duration }): Array<FamilyCall> => {
      // A hidden number has no digits, so it belongs to nobody.
      const number = numberOf(phoneNumber);
      const person = number ? people.get(number) : undefined;
      const startedAt = Number(timestamp);
      const endedAt = startedAt + duration * 1000;
      return person && duration > 0 && dayInIndia(endedAt) === dayInIndia(now)
        ? [{ id, person, seconds: duration, startedAt, endedAt }]
        : [];
    })
    .sort((a, b) => a.endedAt - b.endedAt);
};

export const isLongEnough = ({ seconds }: FamilyCall) => seconds >= CALL_MINUTES * 60;

/** Opens the phone app with the number filled in. */
export const dialLink = (phone: string) =>
  parsePhoneNumberFromString(phone, "IN")?.getURI() ?? `tel:${phone.replaceAll(/\D/g, "")}`;
