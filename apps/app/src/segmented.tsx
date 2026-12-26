import { Pressable, View } from "react-native";

import { SlidingPill, SlotLabel, useSlide } from "@/sliding-pill";

/** Picks one of a few views. The dark pill slides to the chosen one. */
export function Segmented<Id extends string>({
  options,
  value,
  onChange,
}: {
  options: ReadonlyArray<{ id: Id; label: string }>;
  value: Id;
  onChange: (id: Id) => void;
}) {
  const position = useSlide(options.findIndex(({ id }) => id === value));
  return (
    <View accessibilityRole="tablist" className="flex-row gap-1 rounded-full border border-line bg-sand p-1">
      <SlidingPill position={position} slots={options.length} color="bg-ink" />
      {options.map(({ id, label }, index) => (
        <Pressable
          key={id}
          accessibilityRole="tab"
          accessibilityState={{ selected: id === value }}
          hitSlop={4}
          onPress={() => onChange(id)}
          className="min-h-[40px] flex-1 items-center justify-center rounded-full px-1 py-1"
        >
          <SlotLabel position={position} slot={index} selectedColor="#FFFFFF">
            {label}
          </SlotLabel>
        </Pressable>
      ))}
    </View>
  );
}
