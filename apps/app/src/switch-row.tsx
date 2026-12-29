import { Pressable, Text, View } from "react-native";
import { useAnimatedStyle } from "react-native-reanimated";

import type { ColorName } from "@/colors";
import { CARD, TYPE } from "@/design";
import { MotionView, useGrow } from "@/motion";
import { Icon } from "@/ui";
import type { IconName } from "@/ui";

/** How far the knob slides. */
const TRAVEL = 20;

export function SwitchTrack({ on }: { on: boolean }) {
  const slid = useGrow(on ? 1 : 0, { from: on ? 1 : 0, duration: 220 });
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: slid.get() * TRAVEL }] }));
  return (
    <View
      className={`h-[30px] w-[50px] justify-center rounded-full px-[3px] ${on ? "bg-ink" : "bg-line-deep"}`}
    >
      <MotionView style={knob} className={`h-6 w-6 rounded-full ${on ? "bg-on-ink" : "bg-card"}`} />
    </View>
  );
}

export function SwitchRow({
  icon,
  tile,
  inCard = false,
  title,
  note,
  on,
  busy = false,
  onChange,
}: {
  icon?: IconName;
  /** Puts the icon on a coloured square. */
  tile?: { color: ColorName; soft: string };
  /** For a row in a card that has more in it. */
  inCard?: boolean;
  title: string;
  note: string;
  on: boolean;
  busy?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={`${title}. ${note}`}
      accessibilityState={{ checked: on, disabled: busy, busy }}
      disabled={busy}
      onPress={() => onChange(!on)}
      className={`min-h-[60px] flex-row items-center gap-3 px-4 py-3 active:opacity-80 ${inCard ? "" : CARD}`}
    >
      {icon && tile ? (
        <View className={`h-10 w-10 items-center justify-center rounded-2xl ${tile.soft}`}>
          <Icon name={icon} color={tile.color} />
        </View>
      ) : icon ? (
        <Icon name={icon} size={22} />
      ) : null}
      <View className="flex-1">
        <Text className="font-strong text-[15px] leading-[22px] text-ink">{title}</Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>{note}</Text>
      </View>
      <SwitchTrack on={on} />
    </Pressable>
  );
}
