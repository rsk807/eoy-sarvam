import { Pressable, Text } from "react-native";

const KINDS = {
  primary: { box: "bg-ink", text: "text-white" },
  muted: { box: "border border-line bg-sand", text: "text-ink" },
};

/** The full width button without a raised edge, used on the block screen. */
export function FlatButton({
  title,
  kind = "primary",
  onPress,
}: {
  title: string;
  kind?: keyof typeof KINDS;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={`min-h-[48px] items-center justify-center rounded-full px-5 py-3 active:opacity-80 ${KINDS[kind].box}`}
    >
      <Text className={`font-strong text-[14px] leading-5 ${KINDS[kind].text}`}>{title}</Text>
    </Pressable>
  );
}
