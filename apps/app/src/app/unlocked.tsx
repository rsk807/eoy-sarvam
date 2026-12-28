import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { getSecondsLeft, lockNow, openApp } from "@/blocker";
import { TYPE } from "@/design";
import { ScenePage } from "@/scene";
import { countdownText, useEverySecond } from "@/time";
import { Button, Ring } from "@/ui";

export default function UnlockedScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const {
    app,
    package: id,
    receipt,
  } = useLocalSearchParams<{ app?: string; package?: string; receipt?: string }>();
  const [total] = useState(getSecondsLeft);
  const secondsLeft = useEverySecond(getSecondsLeft);
  const over = secondsLeft <= 0;

  return (
    <ScenePage
      header={
        <View className={`self-center rounded-full px-3 py-1 ${over ? "bg-sand" : "bg-good-soft"}`}>
          <Text className={`${over ? "text-ink-soft" : "text-good"} ${TYPE.label}`}>
            {over
              ? t("blocking.blockedAgain")
              : app
                ? t("blocking.appUnlocked", { app })
                : t("blocking.appsUnlocked")}
          </Text>
        </View>
      }
      footer={
        <>
          <Button title={t("common.dashboard")} onPress={() => router.replace("/")} />
          {over ? null : (
            <Button
              title={t("blocking.lockNow")}
              icon="lock"
              kind="secondary"
              onPress={async () => {
                await lockNow();
                router.replace("/");
              }}
            />
          )}
          {app && id && !over ? (
            <Button title={t("blocking.openApp", { app })} kind="quiet" onPress={() => openApp(id)} />
          ) : null}
        </>
      }
    >
      <View className="items-center gap-8">
        <Ring size={248} width={12} progress={total > 0 ? secondsLeft / total : 0}>
          <Text
            maxFontSizeMultiplier={1.1}
            className="font-code text-[52px] leading-[64px] tracking-[-2px] text-ink"
          >
            {countdownText(secondsLeft)}
          </Text>
          <Text className={`text-scene-soft ${TYPE.body}`}>{t("blocking.left")}</Text>
        </Ring>
        <View className="items-center gap-1">
          <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
            {t(over ? "blocking.breakOver" : "blocking.enjoy")}
          </Text>
          <Text className={`max-w-[300px] text-center text-scene-soft ${TYPE.body}`}>
            {over
              ? t("blocking.blockedAgainText")
              : `${receipt ? `${receipt}. ` : ""}${t("blocking.runsOnly")}`}
          </Text>
        </View>
      </View>
    </ScenePage>
  );
}
