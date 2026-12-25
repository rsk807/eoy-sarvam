import { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { initialOf } from "@/contact-picker";
import { TYPE } from "@/design";
import { CALL_MINUTES, CALL_REWARD } from "@/rewards";
import type { FamilyMember } from "@/settings";
import { Icon } from "@/ui";

const FACES_SHOWN = 3;

/** The line between two people on a call, with a dot that keeps travelling along it. */
function CallLine() {
  const travelled = useSharedValue(0);
  useEffect(() => {
    travelled.set(withRepeat(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.quad) }), -1));
  }, [travelled]);
  const style = useAnimatedStyle(() => ({ left: `${travelled.get() * 100}%` }));
  return (
    <View className="mx-3 h-7 flex-1 justify-center">
      <View className="h-0.5 rounded-full bg-white/30" />
      <Animated.View style={[{ position: "absolute", marginLeft: -4 }, style]}>
        <View className="h-2 w-2 rounded-full bg-[#FBBF24]" />
      </Animated.View>
      <View className="absolute self-center rounded-full bg-white px-3 py-1.5">
        <Text className="font-code text-[12px] leading-4 text-charisma">{CALL_MINUTES} min</Text>
      </View>
    </View>
  );
}

/** What a call has to be, and what it pays. */
export function CallBanner({ family }: { family: Array<FamilyMember> }) {
  return (
    <View
      accessible
      accessibilityLabel={`Talk for ${CALL_MINUTES} minutes or more to earn ${CALL_REWARD} Charisma`}
      className="gap-4 rounded-[24px] bg-charisma p-4"
    >
      <View className="flex-row items-center">
        <View className="h-12 w-12 items-center justify-center rounded-full bg-white/20">
          <Icon name="phone" color="#FFFFFF" size={22} />
        </View>
        <CallLine />
        <View className="flex-row">
          {family.length === 0 ? (
            <View className="h-12 w-12 items-center justify-center rounded-full bg-white/20">
              <Icon name="users" color="#FFFFFF" size={22} />
            </View>
          ) : (
            family.slice(0, FACES_SHOWN).map((person, index) => (
              <View
                key={person.id}
                className="h-12 w-12 items-center justify-center rounded-full border-2 border-charisma bg-charisma-soft"
                style={{ marginLeft: index === 0 ? 0 : -14 }}
              >
                <Text className="font-headline text-[18px] leading-6 text-charisma">
                  {initialOf(person.name)}
                </Text>
              </View>
            ))
          )}
        </View>
      </View>
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1">
          <Text className="font-headline text-[18px] leading-6 text-white">
            Talk for {CALL_MINUTES} minutes
          </Text>
          <Text className={`text-white/80 ${TYPE.note}`}>Longer calls count too</Text>
        </View>
        <View className="rounded-full bg-[#FBBF24] px-3 py-1.5">
          <Text className={`text-ink ${TYPE.label}`}>+{CALL_REWARD} Charisma</Text>
        </View>
      </View>
    </View>
  );
}
