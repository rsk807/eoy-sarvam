import { Pressable, Text, View } from "react-native";

import { TYPE } from "@/design";

export function FilterTabs<Id extends string>({
  label,
  options,
  value,
  onChange,
  tall = false,
}: {
  label: string;
  options: ReadonlyArray<{ id: Id; title: string }>;
  value: Id;
  onChange: (id: Id) => void;
  tall?: boolean;
}) {
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      className={`flex-row gap-1 rounded-full border border-line p-1 ${tall ? "bg-sand" : "bg-card"}`}
    >
      {options.map(({ id, title }) => (
        <Pressable
          key={id}
          accessibilityRole="tab"
          accessibilityState={{ selected: id === value }}
          hitSlop={{ top: 12, bottom: 12 }}
          onPress={() => onChange(id)}
          className={`flex-1 items-center rounded-full px-1 ${tall ? "py-2" : "py-1"} ${id === value ? "bg-ink" : ""}`}
        >
          <Text
            numberOfLines={1}
            className={`${TYPE.label} ${id === value ? "text-white" : "text-ink-soft"}`}
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {title}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
