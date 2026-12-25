import { Image } from "expo-image";
import { useKeepAwake } from "expo-keep-awake";
import { useFocusEffect, useRouter } from "expo-router";
import { useEffect } from "react";
import { Alert, BackHandler, Pressable, Text, View } from "react-native";

import { CARD, TYPE, useGoBack } from "@/design";
import { suggestWorkout } from "@/mock/workouts";
import { useSettings } from "@/settings";
import { Tag } from "@/tag";
import { countdownText, useNow } from "@/time";
import { Button, Icon, Ring, SafeArea } from "@/ui";
import { useWorkout, workoutSeconds } from "@/workout";

import gymArt from "../../../assets/gym-card-art.jpg";

/** Leaving sooner than this loses nothing worth a question. */
const ASK_AFTER_SECONDS = 60;

/** 00:18:42 */
const stopwatchText = (seconds: number) => countdownText(seconds).padStart(8, "00:");

function Detail({ label, value, middle = false }: { label: string; value: string; middle?: boolean }) {
  return (
    <View className={`w-1/3 items-center gap-1 ${middle ? "border-x border-line px-1" : ""}`}>
      <Text className={`text-ink-soft ${TYPE.label}`}>{label}</Text>
      <Text className={`text-center text-ink ${TYPE.note}`}>{value}</Text>
    </View>
  );
}

export default function GymTimerScreen() {
  useKeepAwake();
  const router = useRouter();
  const goBack = useGoBack();
  const workout = suggestWorkout(useSettings(({ gym }) => gym));
  const { session, open, pause, resume, end } = useWorkout();
  const now = useNow();
  const seconds = workoutSeconds(session, now);
  const paused = session?.runningSince === null;

  useEffect(() => {
    open();
  }, [open]);

  const quit = () => {
    end();
    goBack();
  };

  const leave = () => {
    if (workoutSeconds(useWorkout.getState().session, Date.now()) < ASK_AFTER_SECONDS) {
      quit();
      return;
    }
    Alert.alert("End this workout?", "The time on this timer will be lost.", [
      { text: "Keep going", style: "cancel" },
      { text: "End workout", style: "destructive", onPress: quit },
    ]);
  };

  useFocusEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      leave();
      return true;
    });
    return () => subscription.remove();
  });

  const finish = () => {
    pause();
    router.push({
      pathname: "/gym/camera",
      params: { seconds: workoutSeconds(useWorkout.getState().session, Date.now()) },
    });
  };

  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-1 justify-between gap-3 px-5 pb-8 pt-7">
        <View className="gap-3">
          <View className="flex-row items-center justify-between">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              hitSlop={2}
              onPress={leave}
              className="h-11 w-11 items-center justify-center rounded-full border border-line bg-card active:opacity-70"
            >
              <Icon name="arrow-left" />
            </Pressable>
            <Tag label={workout.area} tone="strength" />
          </View>
          <View className={`gap-3 p-4 ${CARD}`}>
            <View className="flex-row items-center gap-3">
              <Image
                source={gymArt}
                contentFit="cover"
                style={{ width: 64, height: 64, borderRadius: 16 }}
                accessible={false}
              />
              <Text accessibilityRole="header" className={`flex-1 text-ink ${TYPE.title}`}>
                {workout.name}
              </Text>
            </View>
            <View className="flex-row border-t border-line pt-2">
              <Detail label="Level" value={workout.level} />
              <Detail label="Target" value={workout.target} middle />
              <Detail label="Volume" value={workout.volume} />
            </View>
          </View>
        </View>

        <View className="items-center">
          <Ring
            size={206}
            width={12}
            progress={seconds / (workout.minutes * 60)}
            colors={["#D97706", "#111318"]}
          >
            <View className="items-center gap-1">
              <Text
                accessibilityRole="timer"
                className={`text-ink ${TYPE.headlineLarge}`}
                style={{ fontVariant: ["tabular-nums"] }}
              >
                {stopwatchText(seconds)}
              </Text>
              <Tag label={paused ? "Paused" : "Screen kept awake"} tone="muted" />
            </View>
          </Ring>
        </View>

        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              title={paused ? "Resume" : "Pause"}
              icon={paused ? "play" : "pause"}
              kind="secondary"
              onPress={paused ? resume : pause}
            />
          </View>
          <View className="flex-1">
            <Pressable
              accessibilityRole="button"
              onPress={finish}
              className="min-h-[52px] flex-row items-center justify-center gap-1 rounded-full border border-b-2 border-night bg-ink px-3 active:translate-y-px"
            >
              <Icon name="check" color="#FFFFFF" />
              <Text className={`text-white ${TYPE.labelLarge}`}>Finish Workout</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </SafeArea>
  );
}
