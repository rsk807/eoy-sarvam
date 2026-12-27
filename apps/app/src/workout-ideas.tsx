import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";

import { CARD, RoundButton, TYPE } from "@/design";
import { ExercisePhoto, savePhotos } from "@/exercise-photo";
import { EXERCISES, PLACES, isExercise, suggestWorkout } from "@/exercises";
import type { ExerciseId, Place } from "@/exercises";
import { Segmented } from "@/segmented";
import { useSettings } from "@/settings";
import type { Workout } from "@/settings";
import { countdownText, dayInIndia, useNow } from "@/time";
import { Button, Icon } from "@/ui";
import { useTargetGlasses } from "@/water";
import { finishSet, nextExercise, planFor, secondsOf, setsDone, setsText, settle } from "@/workout-plan";
import type { Person } from "@/workout-plan";

const PLACE_LOOKS = {
  gym: { icon: "dumbbell", label: "gym.atGym" },
  home: { icon: "house", label: "gym.atHome" },
} as const;

/** For someone who skipped the questions in setup. */
const EASY: Person = { goal: "Stay Active", experience: "Beginner" };

/** How much of an exercise suits them, by their goal, experience, weight and height. */
export const usePlan = () => {
  const person = useSettings(({ gym }) => gym) ?? EASY;
  return (id: ExerciseId) => planFor(id, person);
};

/** Exercises to try today, chosen on the phone by the answers from setup. */
export const useIdeas = () => {
  const { goal, experience } = useSettings(({ gym }) => gym) ?? EASY;
  const [place, setPlace] = useState<Place>("gym");
  const [shuffles, setShuffles] = useState(0);
  const today = dayInIndia(useNow());
  const ids = suggestWorkout({
    goal,
    experience,
    place,
    seed: `${today} ${shuffles}`,
  });
  return { ids, place, setPlace, shuffle: () => setShuffles((count) => count + 1) };
};

/** Only a suggestion, so nothing here changes the coins. */
export function WorkoutIdeas({ ids, place, setPlace, shuffle }: ReturnType<typeof useIdeas>) {
  const { t } = useTranslation();
  const planOf = usePlan();
  const known = useSettings(({ gym }) => gym !== undefined);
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
            <View className="px-2">
              <Text numberOfLines={2} className={`text-center text-ink ${TYPE.label}`}>
                {t(`exercises.${id}`)}
              </Text>
              <Text className={`text-center text-ink-soft ${TYPE.note}`}>{setsText(planOf(id), t)}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <Text className={`px-4 text-ink-soft ${TYPE.note}`}>{t(known ? "gym.planNote" : "gym.easyNote")}</Text>
    </View>
  );
}

/** Starts, ends or waits out a set. Resting already shows what comes next. */
function SetControls({ workout, current, now }: { workout: Workout; current: ExerciseId; now: number }) {
  const { t } = useTranslation();
  const planOf = usePlan();
  const saveWorkout = useSettings((settings) => settings.saveWorkout);
  const { ids, sets, timer } = workout;
  const plan = planOf(current);
  const finish = () => saveWorkout(finishSet(workout, current, planOf, Date.now()));
  if (timer) {
    const left = Math.min(timer.seconds, Math.ceil((timer.endsAt - now) / 1000));
    const resting = timer.kind === "rest";
    const otherSide = !resting && plan.eachSide && left <= timer.seconds / 2;
    return (
      <View className="flex-row items-center gap-3">
        <View className="min-w-[88px]">
          <Text
            maxFontSizeMultiplier={1.1}
            className="font-code text-[26px] leading-[32px] tracking-[-1px] text-ink"
          >
            {countdownText(left)}
          </Text>
          <Text accessibilityLiveRegion="polite" className={`text-ink-soft ${TYPE.label}`}>
            {resting ? t("gym.rest") : otherSide ? t("gym.switchSides") : setsText({ ...plan, sets: 1 }, t)}
          </Text>
        </View>
        <View className="flex-1">
          {resting ? (
            <Button title={t("gym.skipRest")} kind="secondary" onPress={() => saveWorkout({ ids, sets })} />
          ) : (
            <Button title={t("gym.setDone")} icon="check" onPress={finish} />
          )}
        </View>
      </View>
    );
  }
  if (setsDone(workout, current) >= plan.sets) {
    return nextExercise(workout, planOf) ? null : (
      <Text className={`text-center text-good ${TYPE.label}`}>{t("gym.allSets")}</Text>
    );
  }
  const seconds = secondsOf(plan);
  return seconds === undefined ? (
    <Button title={t("gym.setDone")} icon="check" onPress={finish} />
  ) : (
    <Button
      title={t("gym.startSet")}
      icon="play"
      onPress={() =>
        saveWorkout({
          ids,
          sets,
          timer: { kind: "set", id: current, seconds, endsAt: Date.now() + seconds * 1000 },
        })
      }
    />
  );
}

/** One circle for each set. Tapping one corrects the count. */
function SetCircles({ workout, current }: { workout: Workout; current: ExerciseId }) {
  const { t } = useTranslation();
  const { sets } = usePlan()(current);
  const saveWorkout = useSettings((settings) => settings.saveWorkout);
  const done = setsDone(workout, current);
  return (
    <View className="flex-row gap-1.5">
      {Array.from({ length: sets }, (_, index) => index + 1).map((set) => (
        <Pressable
          key={set}
          accessibilityRole="checkbox"
          accessibilityLabel={t("gym.setOf", { set, sets })}
          accessibilityState={{ checked: set <= done }}
          onPress={() =>
            saveWorkout({
              ids: workout.ids,
              sets: { ...workout.sets, [current]: set === done ? set - 1 : set },
            })
          }
          className={`h-12 flex-1 items-center justify-center rounded-xl border active:opacity-70 ${set <= done ? "border-good bg-good-soft" : set === done + 1 ? "border-strength bg-card" : "border-line bg-card"}`}
        >
          {set <= done ? (
            <Icon name="check" size={18} color="good" />
          ) : (
            <Text className={`${set === done + 1 ? "text-ink" : "text-ink-soft"} ${TYPE.label}`}>{set}</Text>
          )}
        </Pressable>
      ))}
    </View>
  );
}

/** Goes through the workout set by set, with a rest in between. The exercises can be done in any order. */
export function WorkoutGuide() {
  const { t } = useTranslation();
  const { ids: today } = useIdeas();
  const planOf = usePlan();
  const glasses = useTargetGlasses();
  const now = useNow();
  const saved = useSettings((settings) => settings.workout);
  const saveWorkout = useSettings((settings) => settings.saveWorkout);
  const known = saved?.ids.some(isExercise) ? saved : undefined;
  const before = known ?? { ids: today, sets: {} };
  const workout = settle(before, planOf, now);
  const ranOut = workout !== before;
  useEffect(() => {
    if (ranOut) {
      saveWorkout(workout);
      void notificationAsync(NotificationFeedbackType.Success);
    }
  }, [ranOut, workout, saveWorkout]);
  const [picked, setPicked] = useState<{ id: ExerciseId; done: number }>();

  const ids = workout.ids.filter(isExercise);
  const isFull = (id: ExerciseId) => setsDone(workout, id) >= planOf(id).sets;
  const { timer } = workout;
  // A picked one stays until its last set is done. One that was full already is there to be corrected.
  const chosen =
    picked && (!isFull(picked.id) || setsDone(workout, picked.id) === picked.done) ? picked.id : undefined;
  const running = timer?.kind === "set" ? ids.find((id) => id === timer.id) : undefined;
  const current = running ?? chosen ?? nextExercise(workout, planOf) ?? ids.at(-1);
  if (!current) {
    return null;
  }
  const { category, bodyOnly } = EXERCISES[current];
  const hint = category === "strength" && !bodyOnly ? ` ${t("gym.pickWeight")}` : "";
  return (
    <View className={`overflow-hidden ${CARD}`}>
      <View className="aspect-[2/1]">
        <ExercisePhoto key={current} id={current} moving />
      </View>
      <View className="gap-3 p-3">
        <View accessible accessibilityLiveRegion="polite">
          <View className="flex-row flex-wrap items-baseline justify-between gap-x-3">
            <Text className={`text-ink ${TYPE.title}`}>{t(`exercises.${current}`)}</Text>
            <Text className={`text-strength ${TYPE.label}`}>{setsText(planOf(current), t)}</Text>
          </View>
          <Text className={`text-ink-soft ${TYPE.note}`}>
            {timer?.kind === "rest" ? t("gym.sip", { glasses }) : `${t(`howTo.${current}`)}${hint}`}
          </Text>
        </View>
        <SetCircles workout={workout} current={current} />
        <SetControls workout={workout} current={current} now={now} />
        <View accessibilityRole="tablist" className="flex-row gap-1.5">
          {ids.map((id) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityLabel={t(`exercises.${id}`)}
              accessibilityState={{ selected: id === current, checked: isFull(id) }}
              onPress={() => {
                setPicked({ id, done: setsDone(workout, id) });
                // Going to another exercise stops the set that was running.
                if (timer?.kind === "set" && id !== current) {
                  saveWorkout({ ids: workout.ids, sets: workout.sets });
                }
              }}
              className={`h-12 flex-1 overflow-hidden rounded-xl border-2 active:opacity-70 ${id === current ? "border-strength" : "border-line"}`}
            >
              <ExercisePhoto id={id} />
              {isFull(id) ? (
                <View className="absolute inset-0 items-center justify-center bg-good-soft/80">
                  <Icon name="check" size={18} color="good" />
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>
        <Text className={`text-center text-ink-soft ${TYPE.note}`}>
          {t("gym.ideasDone", { done: ids.filter(isFull).length, all: ids.length })}
        </Text>
      </View>
    </View>
  );
}
