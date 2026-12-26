import { Pressable, Text, View } from "react-native";
import { useAnimatedStyle } from "react-native-reanimated";

import { CARD, TYPE } from "@/design";
import { MotionView, useGrow } from "@/motion";
import { Icon } from "@/ui";
import type { IconName } from "@/ui";

/** How far the knob slides. */
const TRAVEL = 20;

export function SwitchRow({
  icon,
  title,
  note,
  on,
  busy = false,
  onChange,
}: {
  icon?: IconName;
  title: string;
  note: string;
  on: boolean;
  busy?: boolean;
  onChange: (on: boolean) => void;
}) {
  const slid = useGrow(on ? 1 : 0, { from: on ? 1 : 0, duration: 220 });
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: slid.get() * TRAVEL }] }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={`${title}. ${note}`}
      accessibilityState={{ checked: on, disabled: busy, busy }}
      disabled={busy}
      onPress={() => onChange(!on)}
      className={`flex-row items-center gap-4 px-4 py-3.5 active:opacity-80 ${CARD}`}
    >
      {icon ? <Icon name={icon} size={22} /> : null}
      <View className="flex-1">
        <Text className="font-strong text-[15px] leading-[22px] text-ink">{title}</Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>{note}</Text>
      </View>
      <View
        className={`h-[30px] w-[50px] justify-center rounded-full px-[3px] ${on ? "bg-ink" : "bg-line-deep"}`}
      >
        <MotionView style={knob} className={`h-6 w-6 rounded-full ${on ? "bg-on-ink" : "bg-card"}`} />
      </View>
    </Pressable>
  );
}
