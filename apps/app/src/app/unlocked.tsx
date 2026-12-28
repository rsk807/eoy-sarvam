import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";
import { Easing, useSharedValue, withTiming } from "react-native-reanimated";

import { getSecondsLeft, lockNow, openApp } from "@/blocker";
import { BuyButton } from "@/buy-button";
import { ChaiGlass, Counter, FULL, Sky, Steam } from "@/chai-art";
import { useBreakGlass } from "@/chai-stall";
import { TYPE } from "@/design";
import { TABULAR } from "@/player";
import { countdownText, useEverySecond } from "@/time";
import { Button, SafeArea } from "@/ui";

/** The break is a glass of chai, and it is empty when the time is up. */
function BreakGlass({ part, text }: { part: number; text: string }) {
  const { t } = useTranslation();
  const { width, height, left, top } = useBreakGlass();
  const level = useSharedValue(part * FULL);
  useEffect(() => {
    level.set(withTiming(part * FULL, { duration: 1000, easing: Easing.linear }));
  }, [level, part]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left, top, width, height }}>
      {part > 0 ? (
        <View className="absolute inset-x-0 items-center" style={{ top: -height * 0.14 }}>
          <Steam size={width * 0.2} />
        </View>
      ) : null}
      <ChaiGlass width={width} height={height} level={level} />
      <View className="absolute inset-0 items-center justify-center" accessible>
        <Text
          maxFontSizeMultiplier={1.1}
          className="font-code text-[44px] leading-[54px] tracking-[-2px] text-ink"
          style={TABULAR}
        >
          {text}
        </Text>
        <Text maxFontSizeMultiplier={1.1} className={`text-ink ${TYPE.body}`}>
          {t("blocking.left")}
        </Text>
      </View>
    </View>
  );
}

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
  const glass = useBreakGlass();
  const canOpen = app !== undefined && id !== undefined && !over;

  return (
    <View className="flex-1 bg-canvas">
      <Sky />
      <SafeArea edges={["top"]} className="items-center gap-3 px-5 pt-4">
        <View className={`rounded-full px-3 py-1 ${over ? "bg-sand" : "bg-good-soft"}`}>
          <Text className={`${over ? "text-ink-soft" : "text-good"} ${TYPE.label}`}>
            {over
              ? t("blocking.blockedAgain")
              : app
                ? t("blocking.appUnlocked", { app })
                : t("blocking.appsUnlocked")}
          </Text>
        </View>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.2}
          className={`text-center text-ink ${TYPE.headlineLarge}`}
        >
          {t(over ? "blocking.breakOver" : "blocking.enjoy")}
        </Text>
      </SafeArea>
      <Counter top={glass.top + glass.height}>
        <SafeArea edges={["bottom"]} className="flex-1">
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "space-between",
              gap: 24,
              paddingHorizontal: 20,
              paddingVertical: 24,
            }}
          >
            <View className="items-center gap-1">
              {receipt && !over ? (
                <Text className={`text-center text-ink ${TYPE.title}`}>{receipt}</Text>
              ) : null}
              <Text className={`max-w-[300px] text-center text-ink ${TYPE.body}`}>
                {t(over ? "blocking.blockedAgainText" : "blocking.runsOnly")}
              </Text>
            </View>
            <View className="gap-2">
              {canOpen ? <Button title={t("blocking.openApp", { app })} onPress={() => openApp(id)} /> : null}
              <BuyButton
                title={t("blocking.buyMore")}
                onPress={() =>
                  router.replace({
                    pathname: "/buy",
                    params: { ...(app ? { app } : null), ...(id ? { package: id } : null) },
                  })
                }
              />
              <Button title={t("common.dashboard")} kind="secondary" onPress={() => router.replace("/")} />
              {over ? null : (
                <Button
                  title={t("blocking.lockNow")}
                  icon="lock"
                  kind="quiet"
                  onPress={async () => {
                    await lockNow();
                    router.replace("/");
                  }}
                />
              )}
            </View>
          </ScrollView>
        </SafeArea>
      </Counter>
      <BreakGlass part={total > 0 ? Math.max(0, secondsLeft) / total : 0} text={countdownText(secondsLeft)} />
    </View>
  );
}
