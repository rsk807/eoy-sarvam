import { Pressable, Text } from "react-native";

const BOLD = { chosen: "font-label", idle: "font-label" };
const BOLD_WHEN_CHOSEN = { chosen: "font-label", idle: "font-body" };
const CODE = { chosen: "font-code", idle: "font-code" };

const FONTS = {
  label: { ...BOLD, size: "text-[12px] leading-4 tracking-[0.2px]" },
  date: { ...BOLD_WHEN_CHOSEN, size: "text-[12px] leading-[18px]" },
  small: { ...BOLD_WHEN_CHOSEN, size: "text-[11px] leading-4" },
  code: { ...CODE, size: "text-[12px] leading-4" },
  smallCode: { ...CODE, size: "text-[11px] leading-4" },
};

/** One pill in a row where one is chosen, or one that only does something when `selected` is left out. */
export function ChoicePill({
  label,
  selected,
  font = "label",
  idle = "bg-sand",
  idleText = "text-ink",
  onPress,
}: {
  label: string;
  selected?: boolean;
  font?: keyof typeof FONTS;
  idle?: "bg-sand" | "bg-card";
  idleText?: "text-ink" | "text-ink-soft";
  onPress: () => void;
}) {
  const { chosen, idle: idleFont, size } = FONTS[font];
  return (
    <Pressable
      accessibilityRole={selected === undefined ? "button" : "radio"}
      accessibilityState={selected === undefined ? {} : { checked: selected }}
      hitSlop={{ top: 11, bottom: 11 }}
      onPress={onPress}
      className={`min-h-[26px] flex-1 items-center justify-center rounded-full border px-1 py-1 active:opacity-70 ${selected ? "border-ink bg-ink" : `border-line ${idle}`}`}
    >
      <Text
        numberOfLines={1}
        className={`${selected ? `text-white ${chosen}` : `${idleText} ${idleFont}`} ${size}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
