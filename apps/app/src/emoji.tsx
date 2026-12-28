import LottieView from "lottie-react-native";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import books from "../assets/emoji/books.json";
import bronze from "../assets/emoji/bronze.json";
import gold from "../assets/emoji/gold.json";
import letter from "../assets/emoji/letter.json";
import muscle from "../assets/emoji/muscle.json";
import silver from "../assets/emoji/silver.json";
import sprout from "../assets/emoji/sprout.json";
import target from "../assets/emoji/target.json";
import trophy from "../assets/emoji/trophy.json";

/** From Google's Noto Animated Emoji. The target and the sprout end early, on the picture that should stay. */
const EMOJI = { books, bronze, gold, letter, muscle, silver, sprout, target, trophy };
export type EmojiName = keyof typeof EMOJI;

/** Where all the books are on the pile. The others end on the picture that should stay. */
const PILE = 0.4;

/** Plays once and stays, or keeps going while someone waits. It is only decoration, so screen readers skip it. */
export function Emoji({ name, size, loop = false }: { name: EmojiName; size: number; loop?: boolean }) {
  const still = useReducedMotion();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <LottieView
        source={EMOJI[name]}
        autoPlay={!still}
        loop={loop}
        {...(still ? { progress: loop ? PILE : 1 } : null)}
        style={{ width: size, height: size }}
      />
    </View>
  );
}
