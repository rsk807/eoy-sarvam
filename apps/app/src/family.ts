import { Contact, ContactField, ContactsSortOrder } from "expo-contacts";
import { parsePhoneNumberFromString } from "libphonenumber-js";

import type { FamilyMember } from "@/settings";

const RELATIONS = [
  { label: "Mother", names: /\b(mom|mum|mummy|mommy|mother|maa|ma|amma|ammi|aai)\b/i },
  { label: "Father", names: /\b(dad|daddy|father|papa|baba|appa|abbu|pitaji)\b/i },
  { label: "Sister", names: /\b(sister|sis|didi|akka|behen)\b/i },
  { label: "Brother", names: /\b(brother|bro|bhai|bhaiya|anna)\b/i },
];

export const MAX_NAME_LENGTH = 30;
export const MAX_TAG_LENGTH = 12;
export const TAG_IDEAS = ["Mother", "Father", "Sister", "Brother", "Grandma", "Friend"];

/** Guessed from how the contact is saved, such as "Mom" or "Rahul Bhaiya". */
const relationOf = (name: string) => RELATIONS.find(({ names }) => names.test(name))?.label;

/** The tag the user chose, or a guess until they choose one. */
export const tagOf = ({ name, tag }: FamilyMember) => tag ?? relationOf(name) ?? "";

/** +91 98201 ••••12 */
export const maskPhone = (phone: string) => {
  const parsed = parsePhoneNumberFromString(phone, "IN");
  if (!parsed || parsed.nationalNumber.length < 8) {
    return `••••${phone.replaceAll(/\D/g, "").slice(-2)}`;
  }
  const { countryCallingCode, nationalNumber } = parsed;
  return `+${countryCallingCode} ${nationalNumber.slice(0, 5)} ••••${nationalNumber.slice(-2)}`;
};

/** Everyone with a phone number, likely family first. */
export const readContacts = async (): Promise<Array<FamilyMember>> => {
  const contacts = await Contact.getAllDetails([ContactField.FULL_NAME, ContactField.PHONES], {
    sortOrder: ContactsSortOrder.GivenName,
  });
  const people = contacts.flatMap(({ id, fullName, phones }) => {
    const phone = phones?.find(({ number }) => number)?.number;
    return fullName && phone ? [{ id, name: fullName, phone }] : [];
  });
  return people.sort((a, b) => Number(!relationOf(a.name)) - Number(!relationOf(b.name)));
};
