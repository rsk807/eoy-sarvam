import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useAnimatedStyle } from "react-native-reanimated";

import { CAT_RATIO, Cat } from "@/cat";
import { useSetSharing } from "@/friends";
import { messageOf } from "@/me";
import { MotionView, useGrow } from "@/motion";
import { SwitchRow } from "@/switch-row";
import { TourStop } from "@/tour-stops";
import { ErrorText } from "@/ui";

const CAT_WIDTH = 104;
/** How much of the cat shows above the card. */
const OUT = 74;
/** Only its ears, while it hides. */
const HIDING = 22;
/** Half of it rises behind the cat, whose white fur would fade into a light page. */
const SUN = 152;

/** The cat looks over the card while friends can see your breaks, and hides behind it while they can't. */
export function BreakSharing({ sharing }: { sharing: boolean }) {
  const { t } = useTranslation();
  const change = useSetSharing();
  const on = change.isPending ? change.variables : sharing;
  const out = useGrow(on ? 1 : 0, { from: on ? 1 : 0, duration: 380 });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - out.get()) * (OUT - HIDING) }],
  }));
  const rising = useAnimatedStyle(() => ({ transform: [{ scale: out.get() }] }));
  return (
    <View className="mt-auto pt-4">
      {change.isError ? <ErrorText>{messageOf(change.error, t)}</ErrorText> : null}
      <View pointerEvents="none" className="items-end overflow-hidden pr-8" style={{ height: SUN / 2 }}>
        <MotionView
          className="absolute right-2 rounded-full bg-strength-soft"
          style={[{ width: SUN, height: SUN, top: 0 }, rising]}
        />
        <MotionView style={[{ height: CAT_WIDTH * CAT_RATIO, marginTop: SUN / 2 - OUT }, style]}>
          <Cat
            width={CAT_WIDTH}
            arm={on ? "wave" : "down"}
            eyes={on ? "open" : "happy"}
            smile={on}
            tilt={on ? -4 : 0}
          />
        </MotionView>
      </View>
      <TourStop stop="friends">
        <SwitchRow
          title={t("friends.share")}
          note={t("friends.shareNote")}
          on={on}
          busy={change.isPending}
          onChange={(next) => change.mutate(next)}
        />
      </TourStop>
    </View>
  );
}
