import { Pressable, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import { withUniwind } from "uniwind";

import { TYPE } from "@/design";
import { closeness } from "@/sliding-pill";

const AnimatedText = withUniwind(Animated.Text);

/** How much of a title shows while its page is closed. It stays readable in both themes. */
const CLOSED = 0.5;

function Title({ position, slot, text }: { position: SharedValue<number>; slot: number; text: string }) {
  const style = useAnimatedStyle(() => ({
    opacity: CLOSED + (1 - CLOSED) * closeness(position, slot),
  }));
  return (
    <AnimatedText
      numberOfLines={1}
      adjustsFontSizeToFit
      maxFontSizeMultiplier={1.2}
      className={`text-ink ${TYPE.headlineLarge}`}
      style={style}
    >
      {text}
    </AnimatedText>
  );
}

/** The title of a tab with a few pages. Each page has its name here, and the open one is dark. */
export function TitleSwitch({
  titles,
  selected,
  position,
  onChange,
}: {
  titles: Array<string>;
  selected: number;
  position: SharedValue<number>;
  onChange: (slot: number) => void;
}) {
  return (
    <View accessibilityRole="tablist" className="shrink flex-row gap-4">
      {titles.map((text, slot) => (
        <Pressable
          key={text}
          accessibilityRole="tab"
          accessibilityLabel={text}
          accessibilityState={{ selected: slot === selected }}
          onPress={() => onChange(slot)}
          className="min-h-12 shrink justify-center"
        >
          <Title position={position} slot={slot} text={text} />
        </Pressable>
      ))}
    </View>
  );
}
