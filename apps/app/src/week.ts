import { useMutation, useQuery } from "@tanstack/react-query";
import { Asset, requestPermissionsAsync } from "expo-media-library";
import { useIsFocused } from "expo-router";
import { shareAsync } from "expo-sharing";
import { useRef } from "react";
import type { RefObject } from "react";
import { Platform } from "react-native";
import type { HostInstance } from "react-native";
import { captureRef } from "react-native-view-shot";

import { api } from "@/api";
import { FriendlyError } from "@/me";
import { heightOf } from "@/week-card";
import type { Shape } from "@/week-card";

const fetchWeek = async () => {
  const response = await api.week.$get();
  if (response.status !== 200) {
    throw new Error(`/week: ${response.status}`);
  }
  return response.json();
};

export const useWeek = () =>
  useQuery({
    queryKey: ["week"],
    queryFn: fetchWeek,
    subscribed: useIsFocused(),
    // Keeps the last card, so there is something to show offline.
    gcTime: Infinity,
  });

const PICTURE_WIDTH = 1080;
/** A JPEG, because sharing a PNG to Instagram's messages failed on a phone. */
const PICTURE = { width: PICTURE_WIDTH, format: "jpg", quality: 0.95 } as const;
/** The last Android version that asks before an app may save a picture. */
const ANDROID_10 = 29;

const capture = async (card: RefObject<HostInstance | null>, shape: Shape, isLoaded: boolean) => {
  try {
    if (!isLoaded) {
      throw new Error("the background is not there yet");
    }
    return await captureRef(card, { ...PICTURE, height: heightOf(shape, PICTURE_WIDTH) });
  } catch (error) {
    throw new FriendlyError((t) => t("week.pictureFailed"), { cause: error });
  }
};

const share = async (uri: string) => {
  try {
    await shareAsync(uri, { mimeType: "image/jpeg" });
  } catch (error) {
    throw new FriendlyError((t) => t("week.shareFailed"), { cause: error });
  }
};

const save = async (uri: string) => {
  if (Number(Platform.Version) <= ANDROID_10 && !(await requestPermissionsAsync(true)).granted) {
    throw new FriendlyError((t) => t("week.saveRefused"));
  }
  try {
    await Asset.create(uri);
  } catch (error) {
    throw new FriendlyError((t) => t("week.saveFailed"), { cause: error });
  }
};

/** Makes a picture of the card, and shares or saves it. */
export const usePicture = (card: RefObject<HostInstance | null>, shape: Shape, isLoaded: boolean) => {
  const isRunning = useRef(false);
  const { mutate, ...picture } = useMutation({
    mutationFn: async (action: "share" | "save") => {
      const uri = await capture(card, shape, isLoaded);
      await (action === "share" ? share(uri) : save(uri));
    },
    // It never needs the internet.
    networkMode: "always",
    onSettled: () => {
      isRunning.current = false;
    },
  });
  const start = (action: "share" | "save") => {
    // A second tap can come before the buttons are off.
    if (!isRunning.current) {
      isRunning.current = true;
      mutate(action);
    }
  };
  return { ...picture, start };
};
