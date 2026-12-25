import { Text, View } from "react-native";

import { TYPE } from "@/design";
import { Icon } from "@/ui";

/** A coin balance before and after, such as 6 to 2. */
export function BalanceChange({
  from,
  to,
  text = "text-ink",
  color = "#111318",
}: {
  from: number;
  to: number;
  text?: string;
  /** The arrow's colour, matching `text`. */
  color?: string;
}) {
  return (
    <View accessible accessibilityLabel={`${from} to ${to}`} className="flex-row items-center gap-1">
      <Text className={`${text} ${TYPE.label}`}>{from}</Text>
      <Icon name="arrow-right" size={12} color={color} />
      <Text className={`${text} ${TYPE.label}`}>{to}</Text>
    </View>
  );
}
