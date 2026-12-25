import { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { initialOf } from "@/contact-picker";
import { TYPE } from "@/design";
import { CALL_MINUTES, CALL_REWARD } from "@/rewards";
import type { FamilyMember } from "@/settings";
import { Icon } from "@/ui";

const FACES_SHOWN = 3;

/** The line between two people on a call, with a dot that crosses it once. */
function CallLine() {
  const travelled = useSharedValue(0);
  useEffect(() => {
    travelled.set(withDelay(300, withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) })));
  }, [travelled]);
  const style = useAnimatedStyle(() => ({ left: `${travelled.get() * 100}%` }));
  return (
    <View className="mx-3 h-7 flex-1 justify-center">
      <View className="h-0.5 rounded-full bg-charisma/25" />
      <Animated.View style={[{ position: "absolute", marginLeft: -4 }, style]}>
        <View className="h-2 w-2 rounded-full bg-charisma" />
      </Animated.View>
      <View className="absolute self-center rounded-full border border-charisma/25 bg-card px-3 py-1.5">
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
      className="gap-4 rounded-[20px] border border-charisma/25 bg-charisma-soft p-4"
    >
      <View className="flex-row items-center">
        <View className="h-12 w-12 items-center justify-center rounded-full bg-card">
          <Icon name="phone" color="#6D28D9" size={22} />
        </View>
        <CallLine />
        <View className="flex-row">
          {family.length === 0 ? (
            <View className="h-12 w-12 items-center justify-center rounded-full bg-card">
              <Icon name="users" color="#6D28D9" size={22} />
            </View>
          ) : (
            family.slice(0, FACES_SHOWN).map((person, index) => (
              <View
                key={person.id}
                className="h-12 w-12 items-center justify-center rounded-full border-2 border-charisma-soft bg-card"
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
          <Text className="font-headline text-[18px] leading-6 text-ink">
            Talk for {CALL_MINUTES} minutes
          </Text>
          <Text className={`text-ink-soft ${TYPE.note}`}>Longer calls count too</Text>
        </View>
        <View className="rounded-full bg-charisma px-3 py-1.5">
          <Text className={`text-white ${TYPE.label}`}>+{CALL_REWARD} Charisma</Text>
        </View>
      </View>
    </View>
  );
}
