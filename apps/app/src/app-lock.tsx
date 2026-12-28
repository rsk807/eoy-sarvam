import { SecurityLevel, authenticateAsync, getEnrolledLevelAsync } from "expo-local-authentication";
import { useEffect, useEffectEvent } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { create } from "zustand";

import { LogoTile } from "@/design";
import { APP_NAME } from "@/settings";
import { Button } from "@/ui";

/** True when the phone has no screen lock at all, because then there is nothing to ask for. */
const confirmOwner = async (promptMessage: string) => {
  if ((await getEnrolledLevelAsync()) === SecurityLevel.NONE) {
    return true;
  }
  return (await authenticateAsync({ promptMessage })).success;
};

// Lasts until the app is closed, so moving between apps does not ask again.
export const useAppLock = create(() => ({ open: false }));

/** Call after sign-up, which has just asked for the fingerprint. */
export const skipNextLock = () => {
  useAppLock.setState({ open: true });
};

const askToOpen = async (promptMessage: string) => {
  if (await confirmOwner(promptMessage).catch(() => false)) {
    useAppLock.setState({ open: true });
  }
};

export function AppLock() {
  const { t } = useTranslation();
  const open = useAppLock((state) => state.open);

  const unlock = () => {
    void askToOpen(t("start.openApp", { app: APP_NAME }));
  };

  const askFirst = useEffectEvent(unlock);
  useEffect(() => {
    if (!useAppLock.getState().open) {
      askFirst();
    }
  }, []);

  if (open) {
    return null;
  }
  return (
    <View
      className="absolute inset-0 items-center justify-center gap-6 bg-canvas px-8"
      accessibilityViewIsModal
    >
      <LogoTile size={88} radius={20} />
      <Text className="font-headline text-2xl text-ink">{t("start.locked")}</Text>
      <View className="w-full">
        <Button title={t("common.unlock")} icon="fingerprint-pattern" onPress={unlock} />
      </View>
    </View>
  );
}
