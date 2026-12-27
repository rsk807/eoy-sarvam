import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";

import { CARD, RoundButton, TYPE } from "@/design";
import { ExercisePhoto, savePhotos } from "@/exercise-photo";
import { PLACES, isExercise, suggestWorkout } from "@/exercises";
import type { ExerciseId, Place } from "@/exercises";
import { Segmented } from "@/segmented";
import { useSettings } from "@/settings";
import { dayInIndia, useNow } from "@/time";
import { Icon } from "@/ui";

const PLACE_LOOKS = {
  gym: { icon: "dumbbell", label: "gym.atGym" },
  home: { icon: "house", label: "gym.atHome" },
} as const;

/** Exercises to try today, chosen on the phone by the answers from setup. */
export const useIdeas = () => {
  const setup = useSettings(({ gym }) => gym);
  const [place, setPlace] = useState<Place>("gym");
  const [shuffles, setShuffles] = useState(0);
  const today = dayInIndia(useNow());
  const ids = suggestWorkout({
    goal: setup?.goal ?? "Stay Active",
    experience: setup?.experience ?? "Beginner",
    place,
    seed: `${today} ${shuffles}`,
  });
  return { ids, place, setPlace, shuffle: () => setShuffles((count) => count + 1) };
};

/** Only a suggestion, so nothing here changes the coins. */
export function WorkoutIdeas({ ids, place, setPlace, shuffle }: ReturnType<typeof useIdeas>) {
  const { t } = useTranslation();
  const chosen = ids.join(" ");
  useEffect(() => {
    void savePhotos(chosen.split(" ").filter(isExercise));
  }, [chosen]);
  return (
    <View className={`gap-3 py-3 ${CARD}`}>
      <View className="flex-row items-center justify-between gap-3 pl-4 pr-3">
        <Text accessibilityRole="header" className="flex-1 font-strong text-[15px] leading-[22px] text-ink">
          {t("gym.ideas")}
        </Text>
        <RoundButton icon="shuffle" label={t("gym.shuffle")} onPress={shuffle} />
      </View>
      <View className="px-3">
        <Segmented
          label={t("gym.place")}
          options={PLACES.map((id) => ({
            id,
            icon: PLACE_LOOKS[id].icon,
            label: t(PLACE_LOOKS[id].label),
          }))}
          value={place}
          onChange={setPlace}
        />
      </View>
      <ScrollView
        key={chosen}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 12 }}
      >
        {ids.map((id) => (
          <View key={id} accessible className="w-[132px] gap-2 overflow-hidden rounded-2xl bg-canvas pb-2">
            <View className="h-[88px]">
              <ExercisePhoto id={id} />
            </View>
            <Text numberOfLines={2} className={`px-2 text-center text-ink ${TYPE.label}`}>
              {t(`exercises.${id}`)}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/** The exercise to do now, with how it goes. Each one can be ticked off, in any order. */
export function WorkoutGuide() {
  const { t } = useTranslation();
  const { ids: today } = useIdeas();
  const { workout, saveWorkout } = useSettings();
  const saved = workout?.ids.filter(isExercise) ?? [];
  const ids = saved.length > 0 ? saved : today;
  const done = (workout?.done ?? []).filter(isExercise);
  const [picked, setPicked] = useState<ExerciseId>();
  const current = picked ?? ids.find((id) => !done.includes(id)) ?? ids[0];
  if (!current) {
    return null;
  }
  const isDone = done.includes(current);
  const toggle = () => {
    saveWorkout({ ids, done: isDone ? done.filter((id) => id !== current) : [...done, current] });
    // Ticking one off goes on to the next, and taking the tick back stays.
    setPicked(isDone ? current : undefined);
  };
  return (
    <View className={`overflow-hidden ${CARD}`}>
      <View className="aspect-[17/10]">
        <ExercisePhoto key={current} id={current} moving />
      </View>
      <View className="gap-3 p-3">
        <View className="flex-row items-center gap-3">
          <View accessible accessibilityLiveRegion="polite" className="flex-1">
            <Text className={`text-ink ${TYPE.title}`}>{t(`exercises.${current}`)}</Text>
            <Text className={`text-ink-soft ${TYPE.note}`}>{t(`howTo.${current}`)}</Text>
          </View>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={t("gym.exerciseDone")}
            accessibilityState={{ checked: isDone }}
            onPress={toggle}
            className={`h-12 w-12 items-center justify-center rounded-full border active:opacity-70 ${isDone ? "border-good bg-good-soft" : "border-line-deep bg-card"}`}
          >
            <Icon name="check" color={isDone ? "good" : "ink"} />
          </Pressable>
        </View>
        <View accessibilityRole="tablist" className="flex-row gap-1.5">
          {ids.map((id) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityLabel={t(`exercises.${id}`)}
              accessibilityState={{ selected: id === current, checked: done.includes(id) }}
              onPress={() => setPicked(id)}
              className={`h-12 flex-1 overflow-hidden rounded-xl border-2 active:opacity-70 ${id === current ? "border-strength" : "border-line"}`}
            >
              <ExercisePhoto id={id} />
              {done.includes(id) ? (
                <View className="absolute inset-0 items-center justify-center bg-good-soft/80">
                  <Icon name="check" size={18} color="good" />
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>
        <Text className={`text-center text-ink-soft ${TYPE.note}`}>
          {t("gym.ideasDone", { done: ids.filter((id) => done.includes(id)).length, all: ids.length })}
        </Text>
      </View>
    </View>
  );
}
