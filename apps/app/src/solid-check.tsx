import { View } from "react-native";

import { Icon } from "@/ui";

/** A white check on a filled green circle or badge. Lucide only has outlines. */
export function SolidCheck({ size, badge = false }: { size: number; badge?: boolean }) {
  return (
    <View className="items-center justify-center" style={{ width: size, height: size }}>
      <View className="absolute">
        <Icon name={badge ? "badge" : "circle"} size={size} color="#15803D" filled />
      </View>
      <View className="absolute">
        <Icon name="check" size={size * 0.7} color="#FFFFFF" />
      </View>
    </View>
  );
}
