import { Pressable, View } from "react-native";

import { SlidingPill, SlotFade, SlotLabel, useSlide } from "@/sliding-pill";
import { Icon } from "@/ui";
import type { IconName } from "@/ui";

/** Picks one of a few views, or with a label one of a few values. The pill slides to the chosen one. */
export function Segmented<Id extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  /** What is being chosen, read aloud for the whole group. */
  label?: string;
  options: ReadonlyArray<{ id: Id; label: string; icon?: IconName }>;
  value: Id;
  onChange: (id: Id) => void;
}) {
  const position = useSlide(options.findIndex(({ id }) => id === value));
  const picksValue = label !== undefined;
  return (
    <View
      accessibilityRole={picksValue ? "radiogroup" : "tablist"}
      accessibilityLabel={label}
      className="flex-row gap-1 rounded-full bg-sand p-1"
    >
      <SlidingPill position={position} slots={options.length} color="bg-ink" />
      {options.map(({ id, label: text, icon }, slot) => (
        <Pressable
          key={id}
          accessibilityRole={picksValue ? "radio" : "tab"}
          accessibilityState={picksValue ? { checked: id === value } : { selected: id === value }}
          hitSlop={4}
          onPress={() => onChange(id)}
          className="min-h-[40px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full px-1 py-1"
        >
          {icon ? (
            <View>
              <Icon name={icon} size={16} color="ink-soft" />
              <SlotFade position={position} slot={slot}>
                <Icon name={icon} size={16} color="on-ink" />
              </SlotFade>
            </View>
          ) : null}
          <SlotLabel position={position} slot={slot} selectedColor="on-ink">
            {text}
          </SlotLabel>
        </Pressable>
      ))}
    </View>
  );
}
