import { useIsFocused } from "expo-router";
import { useEffect, useEffectEvent } from "react";
import { BackHandler } from "react-native";

/** Android's back goes to an earlier view of the same screen while there is one, and leaves the screen otherwise. */
export const useBackTo = (goBack: (() => void) | undefined) => {
  const active = useIsFocused() && goBack !== undefined;
  const back = useEffectEvent(() => goBack?.());
  useEffect(() => {
    if (!active) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => subscription.remove();
  }, [active]);
};
