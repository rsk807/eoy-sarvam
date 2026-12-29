import { Alert, Linking } from "react-native";

import type { ColorName } from "@/colors";
import type { IconName } from "@/ui";

export const APP_NAME = "Dopify";
export const COPYRIGHT_YEAR = new Date().getFullYear();
export const SARVAM_HOST = "sarvam.ai";
export const SARVAM_URL = "https://www.sarvam.ai";

export const openExternalUrl = async (url: string, label?: string): Promise<void> => {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(label ?? url, url);
  }
};

export type GreetingKey = "about.greetingIntro" | "about.greetingEarn" | "about.greetingAgent";

export type RestingEyes = "happy" | "wink" | "open";

export type CatGreeting = {
  readonly key: GreetingKey;
  readonly eyes: RestingEyes;
  readonly tilt: number;
};

export const CAT_GREETINGS: ReadonlyArray<CatGreeting> = [
  { key: "about.greetingIntro", eyes: "happy", tilt: 0 },
  { key: "about.greetingEarn", eyes: "wink", tilt: 4 },
  { key: "about.greetingAgent", eyes: "open", tilt: -4 },
];

export const HOW_IT_WORKS_STEPS: ReadonlyArray<{
  icon: IconName;
  color: ColorName;
  titleKey: "about.stepLocked" | "about.stepEarn" | "about.stepSpend";
  noteKey: "about.stepLockedNote" | "about.stepEarnNote" | "about.stepSpendNote";
}> = [
  {
    icon: "lock",
    color: "ink",
    titleKey: "about.stepLocked",
    noteKey: "about.stepLockedNote",
  },
  {
    icon: "coins",
    color: "strength",
    titleKey: "about.stepEarn",
    noteKey: "about.stepEarnNote",
  },
  {
    icon: "hourglass",
    color: "good",
    titleKey: "about.stepSpend",
    noteKey: "about.stepSpendNote",
  },
];

export const PRIVACY_PROMISES: ReadonlyArray<{
  icon: IconName;
  color: ColorName;
  titleKey:
    | "about.promiseOfflineTitle"
    | "about.promiseContactsTitle"
    | "about.promisePhotosTitle"
    | "about.promiseLaptopTitle";
  noteKey: "about.promiseOffline" | "about.promiseContacts" | "about.promisePhotos" | "about.promiseLaptop";
}> = [
  {
    icon: "wifi-off",
    color: "health",
    titleKey: "about.promiseOfflineTitle",
    noteKey: "about.promiseOffline",
  },
  {
    icon: "phone",
    color: "charisma",
    titleKey: "about.promiseContactsTitle",
    noteKey: "about.promiseContacts",
  },
  {
    icon: "camera-off",
    color: "strength",
    titleKey: "about.promisePhotosTitle",
    noteKey: "about.promisePhotos",
  },
  {
    icon: "laptop",
    color: "mind",
    titleKey: "about.promiseLaptopTitle",
    noteKey: "about.promiseLaptop",
  },
];

export const SARVAM_MODELS: ReadonlyArray<{
  name: string;
  key: "about.bulbul" | "about.translate" | "about.model105b" | "about.saaras" | "about.tokenFactory";
  icon: IconName;
  color: ColorName;
}> = [
  { name: "Bulbul", key: "about.bulbul", icon: "audio-lines", color: "mind" },
  { name: "Sarvam Translate", key: "about.translate", icon: "languages", color: "health" },
  { name: "Sarvam 105B", key: "about.model105b", icon: "brain", color: "charisma" },
  { name: "Saaras", key: "about.saaras", icon: "mic", color: "strength" },
  { name: "Token Factory", key: "about.tokenFactory", icon: "scan-eye", color: "good" },
];

export type TeamCatVariant = "stud" | "shades" | "propeller";

export type TeamMember = {
  readonly variant: TeamCatVariant;
  readonly name: string;
  readonly handle: string;
  readonly soft: string;
};

export const TEAM_MEMBERS: ReadonlyArray<TeamMember> = [
  { variant: "stud", name: "Yashraj Narke", handle: "@yashraj-n", soft: "bg-strength-soft" },
  { variant: "shades", name: "Sushant Kumar", handle: "@rsk807", soft: "bg-mind-soft" },
  { variant: "propeller", name: "Dhiraj Rajput", handle: "@dhiraj-rajput", soft: "bg-charisma-soft" },
];

export const KNOW_MORE_LINKS: ReadonlyArray<{
  kind: "github" | "website";
  titleKey: "about.github" | "about.website";
  note: string;
  url: string;
}> = [
  {
    kind: "github",
    titleKey: "about.github",
    note: "github.com/yashraj-n/dopify",
    url: "https://github.com/yashraj-n/dopify",
  },
  {
    kind: "website",
    titleKey: "about.website",
    note: "dopify.antiroot.tech",
    url: "https://dopify.antiroot.tech",
  },
];
