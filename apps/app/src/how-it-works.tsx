import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, View } from "react-native";

import { CatTour } from "@/cat-tour";
import { ChapterPicker } from "@/chapter-picker";
import type { Part } from "@/chapter-picker";
import { Practice } from "@/practice";
import { Button, SafeArea } from "@/ui";

/** First a practice round, and then a walk through the app. On a replay they pick where to start. */
export function HowItWorks({ replay = false, onDone }: { replay?: boolean; onDone: () => void }) {
  const { t } = useTranslation();
  const [part, setPart] = useState<Part | undefined>(replay ? undefined : "practice");
  const practicingAgain = replay && part === "practice";
  useEffect(() => {
    if (!practicingAgain) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setPart(undefined);
      return true;
    });
    return () => subscription.remove();
  }, [practicingAgain]);

  if (!part) {
    return <ChapterPicker onPick={setPart} onBack={onDone} />;
  }
  if (part !== "practice") {
    return <CatTour from={part} onBack={() => setPart(replay ? undefined : "practice")} onDone={onDone} />;
  }
  return (
    <View className="flex-1">
      <Practice onDone={() => setPart("home")} />
      <SafeArea edges={["top"]} pointerEvents="box-none" className="absolute right-3 top-1 z-20">
        <Button title={t("common.skip")} kind="quiet" onPress={onDone} />
      </SafeArea>
    </View>
  );
}
