import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import {
  continueBreak,
  minutesBack,
  settle,
  useChallengeStatus,
  useProveChallenge,
  useSkip,
} from "@/challenge";
import { BackButton, CARD, TYPE } from "@/design";
import { AcceptedPill, PhotoCheck } from "@/photo-check";
import { initialsOf } from "@/player";
import { ScenePage } from "@/scene";
import { useSettings } from "@/settings";
import type { HeldBreak } from "@/settings";
import { Button, COINS, Icon, SafeArea } from "@/ui";

const minuteText = (minutes: number) => `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;

/** What is left once the challenge is over. */
type Outcome =
  | { how: "done"; held: HeldBreak; earned: number }
  /** Skipped, and the app is about to go away. */
  | { how: "leaving" }
  /** Midnight ended it, or the server took it back. */
  | { how: "over"; minutes: number };

function Arrived({
  held,
  onAccept,
  onLeaving,
}: {
  held: HeldBreak;
  onAccept: () => void;
  onLeaving: () => void;
}) {
  const { t } = useTranslation();
  const skip = useSkip(held, onLeaving);
  const { from, title, proof, currency, reward, lastSeconds, seconds } = held;
  const coin = COINS[currency];
  const { done, skipped } = minutesBack(seconds);
  return (
    <ScenePage
      header={
        <View className="self-center rounded-full bg-card px-3.5 py-1.5">
          <Text className={`text-ink ${TYPE.note}`}>Break paused, {done} min left</Text>
        </View>
      }
      footer={
        <>
          <View className={`mb-1 flex-row items-center gap-3.5 px-4 py-3.5 ${CARD}`}>
            <Icon name={coin.icon} size={22} color={coin.color} />
            <View className="flex-1">
              <Text className="font-strong text-[15px] leading-[22px] text-ink">
                Keep your {minuteText(done)}
              </Text>
              <Text className={`text-ink-soft ${TYPE.note}`}>
                +{reward} {t(`coins.${currency}`)} each
              </Text>
            </View>
          </View>
          <Button title="Do it" disabled={skip.isPending} onPress={onAccept} />
          <Button
            title={
              skipped > 0
                ? `Skip and lose ${minuteText(done - skipped)}`
                : `Skip and stop in ${lastSeconds} seconds`
            }
            kind="secondary"
            busy={skip.isPending}
            onPress={() => skip.mutate()}
          />
        </>
      }
    >
      <View className="items-center gap-3 px-2">
        <View className={`h-[72px] w-[72px] items-center justify-center rounded-full ${coin.soft}`}>
          <Text allowFontScaling={false} className={`font-headline text-[24px] leading-8 ${coin.text}`}>
            {initialsOf(from)}
          </Text>
        </View>
        <Text className="text-center font-title text-[18px] leading-6 text-ink">@{from} challenges you</Text>
        <Text
          accessibilityRole="header"
          className="text-center font-headline text-[34px] leading-[40px] tracking-[-0.8px] text-ink"
        >
          {title}
        </Text>
        <Text className={`text-center text-scene-soft ${TYPE.body}`}>{proof}</Text>
      </View>
    </ScenePage>
  );
}

function Prove({
  held,
  onBack,
  onDone,
}: {
  held: HeldBreak;
  onBack: () => void;
  onDone: (earned: number) => void;
}) {
  const check = useProveChallenge(held, onDone);
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between px-5 py-3">
        <View className="w-12">
          <BackButton onPress={onBack} />
        </View>
        <Text accessibilityRole="header" className={`text-ink ${TYPE.title}`}>
          Prove it
        </Text>
        <View className="w-12" />
      </View>
      <View className="gap-1 px-5 pb-4">
        <Text className={`text-ink ${TYPE.headline}`}>{held.title}</Text>
        <Text className={`text-ink ${TYPE.body}`}>{held.proof}</Text>
      </View>
      <PhotoCheck check={check} />
    </SafeArea>
  );
}

function Done({ held: { seconds, currency, from }, earned }: { held: HeldBreak; earned: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  const coin = COINS[currency];
  return (
    <ScenePage
      header={<AcceptedPill />}
      footer={
        <>
          <Button title="Continue break" onPress={continueBreak} />
          <Button title="Save it for later" kind="secondary" onPress={() => router.dismissTo("/")} />
        </>
      }
    >
      <View className="items-center">
        <Text className={`text-scene-soft ${TYPE.body}`}>You get back</Text>
        <Text
          accessibilityRole="header"
          accessibilityLabel={minuteText(minutesBack(seconds).done)}
          maxFontSizeMultiplier={1.2}
          className="font-headline text-[88px] leading-[96px] tracking-[-3px] text-ink"
        >
          {minutesBack(seconds).done}
          <Text className="text-[28px] tracking-normal"> min</Text>
        </Text>
        <View className={`mt-5 flex-row items-center gap-3 px-4 py-3 ${CARD}`}>
          <Icon name={coin.icon} size={22} color={coin.color} />
          <View className="shrink">
            <Text className="font-strong text-[15px] leading-[22px] text-ink">
              {earned > 0 ? `+${earned} ${t(`coins.${currency}`)}` : "Challenge done"}
            </Text>
            <Text className={`text-ink-soft ${TYPE.note}`}>
              {earned > 0 ? `From @${from}'s challenge` : "You've reached today's limit for challenge coins"}
            </Text>
          </View>
        </View>
      </View>
    </ScenePage>
  );
}

function Over({ minutes }: { minutes: number }) {
  const router = useRouter();
  return (
    <ScenePage
      header={null}
      footer={<Button title="Back to dashboard" onPress={() => router.dismissTo("/")} />}
    >
      <View className="items-center gap-2">
        <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
          This challenge is over
        </Text>
        <Text className={`text-center text-scene-soft ${TYPE.body}`}>
          {minutes > 0 ? `You have ${minuteText(minutes)} of your break back.` : "Your break is over too."}
        </Text>
      </View>
    </ScenePage>
  );
}

function Held({ held, onOutcome }: { held: HeldBreak; onOutcome: (outcome: Outcome) => void }) {
  const [proving, setProving] = useState(false);
  const { data: status } = useChallengeStatus(held.id);

  useEffect(() => {
    if (status === undefined || status === "open") {
      return;
    }
    settle(held, status)
      .then((minutes) => onOutcome({ how: "over", minutes }))
      .catch((error: unknown) => console.error("Could not give the break back:", error));
  }, [held, status, onOutcome]);

  return proving ? (
    <Prove
      held={held}
      onBack={() => setProving(false)}
      onDone={(earned) => onOutcome({ how: "done", held, earned })}
    />
  ) : (
    <Arrived held={held} onAccept={() => setProving(true)} onLeaving={() => onOutcome({ how: "leaving" })} />
  );
}

export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const heldBreak = useSettings((settings) => settings.heldBreak);
  const [outcome, setOutcome] = useState<Outcome>();
  if (heldBreak && heldBreak.id === id) {
    return <Held key={id} held={heldBreak} onOutcome={setOutcome} />;
  }
  if (outcome?.how === "done") {
    return <Done held={outcome.held} earned={outcome.earned} />;
  }
  if (outcome?.how === "leaving") {
    return (
      <ScenePage header={null} footer={null}>
        {null}
      </ScenePage>
    );
  }
  return <Over minutes={outcome?.minutes ?? 0} />;
}
