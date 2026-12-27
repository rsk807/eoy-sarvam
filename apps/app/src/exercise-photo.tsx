import { Image } from "expo-image";
import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { photosOf } from "@/exercises";
import type { ExerciseId } from "@/exercises";
import { Icon } from "@/ui";

/** How long each position stays, and how long it takes to get to the other one. */
const HOLD_MS = 900;
const FADE = { duration: 350, easing: Easing.inOut(Easing.ease) };
const FILL = { width: "100%", height: "100%" } as const;

/** Saves the photos on the phone, so they also show at a gym without signal. */
export const savePhotos = (ids: ReadonlyArray<ExerciseId>) => Image.prefetch(ids.flatMap(photosOf), "disk");

function Photo({ url }: { url: string }) {
  return <Image source={url} cachePolicy="disk" contentFit="cover" style={FILL} accessible={false} />;
}

/**
 * Fills the box around it, which should be 3:2. The icon shows until the photo is there.
 * A moving one goes back and forth between the start and the end of the exercise. The other shows the end,
 * because the start is often only someone standing or kneeling.
 */
export function ExercisePhoto({ id, moving = false }: { id: ExerciseId; moving?: boolean }) {
  const [start, end] = photosOf(id);
  const still = useReducedMotion();
  const shown = useSharedValue(0);
  useEffect(() => {
    if (moving && !still) {
      shown.set(
        withRepeat(
          withSequence(withDelay(HOLD_MS, withTiming(1, FADE)), withDelay(HOLD_MS, withTiming(0, FADE))),
          -1,
        ),
      );
    }
  }, [moving, still, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return (
    <View className="h-full w-full flex-row items-center justify-center overflow-hidden bg-sand">
      <Icon name="dumbbell" color="ink-soft" />
      <View className="absolute inset-0 flex-row">
        <View className="flex-1">
          <Photo url={moving ? start : end} />
        </View>
        {moving && still ? (
          <View className="flex-1">
            <Photo url={end} />
          </View>
        ) : null}
      </View>
      {moving && !still ? (
        <Animated.View style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }, style]}>
          <Photo url={end} />
        </Animated.View>
      ) : null}
    </View>
  );
}
