import { SecurityLevel, authenticateAsync, getEnrolledLevelAsync } from "expo-local-authentication";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { Button, Logo } from "@/ui";

/** True when the phone has no screen lock at all, because then there is nothing to ask for. */
export const confirmOwner = async (promptMessage: string) => {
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

const askToOpen = async () => {
  unlocked = unlocked || (await confirmOwner("Open Stop Procrastinating").catch(() => false));
  return unlocked;
};

export function AppLock() {
  const [open, setOpen] = useState(unlocked);

  const unlock = () => {
    void askToOpen().then(setOpen);
  };

  useEffect(() => {
    if (!unlocked) {
      void askToOpen().then(setOpen);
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
      <Text className="font-headline text-2xl text-ink">Locked</Text>
      <View className="w-full">
        <Button title="Unlock" icon="fingerprint-pattern" onPress={unlock} />
      </View>
    </View>
  );
}
