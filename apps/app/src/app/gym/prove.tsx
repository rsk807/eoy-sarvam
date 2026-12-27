import { Image } from "expo-image";
import { Redirect, usePreventRemove, useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, Text, View } from "react-native";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";

import { Composer } from "@/composer";
import { BackButton, TYPE, useGoBack } from "@/design";
import { isExercise } from "@/exercises";
import { useCheckWorkout, useGym } from "@/gym";
import { messageOf } from "@/me";
import { AcceptedPill, Refusal, Viewfinder, usePhoto } from "@/photo-check";
import { ScenePage } from "@/scene";
import { useSettings } from "@/settings";
import { Button, COINS, ErrorText, Icon, SafeArea } from "@/ui";
import { usePlan } from "@/workout-ideas";
import { setsText } from "@/workout-plan";

const COIN = COINS.strength;
/** The button moves up with the keyboard, and the text field has to stay above it. */
const FOOTER_SPACE = 128;

/** An example that fits what they train for. */
const EXAMPLES = {
  "Build Muscle": "gym.exampleMuscle",
  "Lose Fat": "gym.exampleFat",
  "Stay Active": "gym.exampleActive",
} as const;

function Accepted({ earned, workout, minutes }: { earned: number; workout: string; minutes: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  const coin = t("coins.strength");
  return (
    <ScenePage
      header={<AcceptedPill title={t("gym.accepted")} />}
      footer={
        <>
          <Text className={`pb-2 text-center text-scene-soft ${TYPE.note}`}>{t("gym.tomorrow")}</Text>
          <Button title={t("common.done")} onPress={() => router.dismissTo("/")} />
        </>
      }
    >
      <View className="items-center gap-3">
        <View className={`h-24 w-24 items-center justify-center rounded-[28px] ${COIN.soft}`}>
          <Icon name={COIN.icon} size={44} color={COIN.color} />
        </View>
        <Text
          accessibilityRole="header"
          accessibilityLabel={`+${earned} ${coin}`}
          maxFontSizeMultiplier={1.2}
          className="text-center font-headline text-[72px] leading-[84px] tracking-[-2px] text-ink"
        >
          {`+${earned}`}
          <Text className="text-[28px] tracking-normal"> {coin}</Text>
        </Text>
        <Text className={`max-w-[300px] text-center text-scene-soft ${TYPE.body}`}>
          {t("gym.result", { workout, count: minutes })}
        </Text>
      </View>
    </ScenePage>
  );
}

function Prove({ id }: { id: string }) {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const goal = useSettings(({ gym }) => gym?.goal) ?? "Build Muscle";
  const check = useCheckWorkout(id);
  const [photo, setPhoto] = usePhoto();
  const workout = useSettings((settings) => settings.workout);
  const planOf = usePlan();
  /** The sets they did are a start, and they can still change it. */
  const [counted] = useState(() =>
    (workout?.ids ?? [])
      .filter(isExercise)
      .map((id) => ({ id, sets: workout?.sets[id] ?? 0 }))
      .filter(({ sets }) => sets > 0)
      .map(({ id, sets }) => `${t(`exercises.${id}`)} ${setsText({ ...planOf(id), sets }, t)}`)
      .join(", "),
  );
  const [text, setText] = useState(counted);
  const [leaving, setLeaving] = useState(false);
  const words = text.trim();
  const { data: result, variables: sent, error, isPending } = check;

  usePreventRemove(!result?.done && !leaving && (photo !== undefined || words !== counted), ({ repeat }) =>
    Alert.alert(t("gym.leaveTitle"), t("gym.leaveText"), [
      { text: t("maths.stay"), style: "cancel" },
      {
        text: t("maths.leave"),
        style: "destructive",
        onPress: () => {
          setLeaving(true);
          repeat();
        },
      },
    ]),
  );

  if (result?.done) {
    return <Accepted earned={result.earned} workout={result.workout} minutes={result.minutes} />;
  }
  // A refusal goes away once the refused part is new.
  const badPhoto = result?.about === "photo" && sent?.photo === photo ? result.reason : undefined;
  const badWords = result?.about === "words" && sent?.words === words ? result.reason : undefined;
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between px-5 py-3">
        <View className="w-12">
          <BackButton onPress={goBack} />
        </View>
        <Text accessibilityRole="header" className={`text-ink ${TYPE.title}`}>
          {t("todos.prove")}
        </Text>
        <View className="w-12" />
      </View>
      <KeyboardAwareScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        bottomOffset={FOOTER_SPACE}
        contentContainerStyle={{ flexGrow: 1, gap: 12, paddingHorizontal: 20, paddingBottom: 12 }}
      >
        <View className="min-h-[280px] flex-1 overflow-hidden rounded-[24px] bg-night">
          {photo ? (
            <>
              <Image
                source={photo}
                cachePolicy="none"
                contentFit="cover"
                style={{ flex: 1 }}
                accessibilityLabel={t("todos.yourPhoto")}
              />
              {isPending ? null : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPhoto(undefined)}
                  className="absolute bottom-3 right-3 min-h-[48px] flex-row items-center gap-2 rounded-full bg-card px-4 active:opacity-80"
                >
                  <Icon name="camera" size={18} />
                  <Text className={`text-ink ${TYPE.label}`}>{t("todos.retake")}</Text>
                </Pressable>
              )}
            </>
          ) : (
            <Viewfinder onPhoto={setPhoto} />
          )}
        </View>
        {badPhoto ? (
          <Refusal>{badPhoto}</Refusal>
        ) : (
          <Text className={`text-center text-ink-soft ${TYPE.note}`}>{t("todos.photoPrivate")}</Text>
        )}
        <Text accessibilityRole="header" className={`pt-1 text-ink ${TYPE.title}`}>
          {t("gym.question")}
        </Text>
        <Composer
          text={text}
          onText={setText}
          placeholder={t(EXAMPLES[goal])}
          label={t("gym.question")}
          box="bg-card"
          busy={isPending}
        />
        {badWords ? <Refusal>{badWords}</Refusal> : null}
      </KeyboardAwareScrollView>
      <KeyboardStickyView>
        <View className="gap-3 bg-canvas px-5 pb-4 pt-2">
          {error ? <ErrorText>{messageOf(error, t)}</ErrorText> : null}
          <Button
            title={t(isPending ? "todos.checking" : error ? "common.tryAgain" : "gym.check")}
            icon="sparkles"
            busy={isPending}
            disabled={!photo || words === "" || badPhoto !== undefined || badWords !== undefined}
            onPress={() => {
              if (photo) {
                check.mutate({ words, photo });
              }
            }}
          />
        </View>
      </KeyboardStickyView>
    </SafeArea>
  );
}

export default function ProveWorkoutScreen() {
  const { data: gym } = useGym();
  // Being paid or running out of time ends the session, and this screen still has to show the answer.
  const [id] = useState(gym?.session?.id);
  return id ? <Prove id={id} /> : <Redirect href="/gym" />;
}
