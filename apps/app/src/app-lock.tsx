import { SecurityLevel, authenticateAsync, getEnrolledLevelAsync } from "expo-local-authentication";
import { useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { APP_NAME } from "@/settings";
import { Button, Logo } from "@/ui";

/** True when the phone has no screen lock at all, because then there is nothing to ask for. */
const confirmOwner = async (promptMessage: string) => {
  if ((await getEnrolledLevelAsync()) === SecurityLevel.NONE) {
    return true;
  }
  return (await authenticateAsync({ promptMessage })).success;
};

// Lasts until the app is closed, so moving between apps does not ask again.
let unlocked = false;

/** Call after sign-up, which has just asked for the fingerprint. */
export const skipNextLock = () => {
  unlocked = true;
};

const askToOpen = async (promptMessage: string) => {
  unlocked = unlocked || (await confirmOwner(promptMessage).catch(() => false));
  return unlocked;
};

export function AppLock() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(unlocked);

  const unlock = () => {
    void askToOpen(t("start.openApp", { app: APP_NAME })).then(setOpen);
  };

  const askFirst = useEffectEvent(unlock);
  useEffect(() => {
    if (!unlocked) {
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
      <Logo size={88} />
      <Text className="font-headline text-2xl text-ink">{t("start.locked")}</Text>
      <View className="w-full">
        <Button title={t("common.unlock")} icon="fingerprint-pattern" onPress={unlock} />
      </View>
    </View>
  );
}
