import { Text, View } from "react-native";

import { TYPE } from "@/design";
import { Emoji } from "@/emoji";

/** Fills the page while AI writes or checks something. */
export function Waiting({ text }: { text: string }) {
  return (
    <View className="flex-1 items-center justify-center gap-4 px-8">
      <Emoji name="books" size={128} loop />
      <Text className={`text-center text-ink-soft ${TYPE.body}`}>{text}</Text>
    </View>
  );
}
