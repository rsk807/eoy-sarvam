import { Pressable, Text } from "react-native";

const KINDS = {
  primary: { box: "bg-ink", text: "text-white" },
  muted: { box: "border border-line bg-sand", text: "text-ink" },
};

/** The full width button without a raised edge, used on the block and settings screens. */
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

/** The small black button on the right of a page header. */
export function HeaderButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={10}
      onPress={onPress}
      className="rounded-full bg-ink px-3.5 py-1.5 active:opacity-80"
    >
      <Text className="font-strong text-[12px] leading-4 text-white">{title}</Text>
    </Pressable>
  );
}
