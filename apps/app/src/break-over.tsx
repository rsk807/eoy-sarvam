import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { useBlockedApp } from "@/blocked-app";
import { CoinPill } from "@/coins";
import { CARD, TYPE } from "@/design";
import { Rise } from "@/motion";
import { clearBlockerNotification } from "@/notifications";
import { ScenePage } from "@/scene";
import { useAnyChapter, useSuggestion } from "@/suggestion";
import type { Suggestion } from "@/suggestion";
import { Button } from "@/ui";

/** Nobody waits longer than this for the suggestion. */
const WAIT_MS = 2000;
const COVER = { width: 84, height: 126 };

/** The first suggestion that is there in time, and it stays. */
const useFirstSuggestion = () => {
  const suggestion = useSuggestion();
  const anyChapter = useAnyChapter();
  const [late, setLate] = useState(false);
  const [first, setFirst] = useState<Suggestion>();
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), WAIT_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!first && (suggestion || late)) {
    setFirst(suggestion ?? anyChapter);
  }
  return first;
};

function SuggestionCard({ art, note, title, reward, onPress }: Suggestion) {
  return (
    <Rise>
      <Pressable
        accessible={false}
        onPress={onPress}
        className={`flex-row items-center gap-4 p-4 active:opacity-80 ${CARD}`}
      >
        <View className="overflow-hidden rounded-lg bg-sand" style={COVER}>
          {art}
        </View>
        <View className="flex-1 items-start gap-1">
          <Text className={`text-ink-soft ${TYPE.note}`}>{note}</Text>
          <Text numberOfLines={3} className={`text-ink ${TYPE.headline}`}>
            {title}
          </Text>
          {reward ? (
            <View className="pt-1">
              <CoinPill currency="mind" points={reward} />
            </View>
          ) : null}
        </View>
      </Pressable>
    </Rise>
  );
}

/** Ends a break kindly, with one thing to do next. */
export function BreakOver() {
  const { t } = useTranslation();
  const router = useRouter();
  const { name, target } = useBlockedApp();
  const anyChapter = useAnyChapter();
  const suggestion = useFirstSuggestion();

  useEffect(() => {
    clearBlockerNotification().catch((error: unknown) =>
      console.error("The blocker's notification stayed:", error),
    );
  }, []);

  return (
    <ScenePage
      header={
        <View className="self-center rounded-full bg-card px-3 py-1.5">
          <Text className={`text-center text-ink ${TYPE.note}`}>
            {name ? t("blocking.pausedAgain", { name }) : t("blocking.blockedAgain")}
          </Text>
        </View>
      }
      footer={
        <>
          <Button title={(suggestion ?? anyChapter).action} onPress={(suggestion ?? anyChapter).onPress} />
          <Button title={t("blocking.backToWork")} kind="secondary" onPress={() => router.replace("/")} />
          <Button
            title={t("blocking.buyMore")}
            kind="quiet"
            onPress={() => router.navigate({ pathname: "/buy", params: target })}
          />
        </>
      }
    >
      <View className="w-full gap-8">
        <View className="items-center gap-2">
          <Text
            accessibilityRole="header"
            className="max-w-[280px] text-center font-headline text-[36px] leading-[44px] tracking-[-0.5px] text-ink"
          >
            {t("blocking.breakOver")}
          </Text>
          <Text className={`text-center text-scene-soft ${TYPE.body}`}>{t("blocking.howAbout")}</Text>
        </View>
        {suggestion ? <SuggestionCard {...suggestion} /> : <View style={{ height: COVER.height + 34 }} />}
      </View>
    </ScenePage>
  );
}
