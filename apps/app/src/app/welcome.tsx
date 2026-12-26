import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import type { ColorName } from "@/colors";
import { CARD, LogoTile, TYPE } from "@/design";
import { AppLanguageSheet } from "@/language-sheet";
import { ENGLISH, LANGUAGES } from "@/languages";
import { Rise } from "@/motion";
import { ScenePage } from "@/scene";
import { APP_NAME, useLanguage } from "@/settings";
import { Button, Icon } from "@/ui";
import type { IconName } from "@/ui";

type Step = {
  text: "start.stepWorking" | "start.stepLock" | "start.stepUnlock";
  icon: IconName;
  color: ColorName;
  soft: string;
};

const STEPS: Array<Step> = [
  { text: "start.stepWorking", icon: "laptop", color: "mind", soft: "bg-mind-soft" },
  {
    text: "start.stepLock",
    icon: "lock",
    color: "strength",
    soft: "bg-strength-soft",
  },
  { text: "start.stepUnlock", icon: "droplet", color: "health", soft: "bg-health-soft" },
];

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const language = useLanguage();
  const [picking, setPicking] = useState(false);
  return (
    <View className="flex-1">
      <ScenePage
        climbed={0.55}
        header={
          <View className="flex-row items-center gap-3">
            <LogoTile size={36} radius={10} />
            <Text className="flex-1 font-strong text-[15px] leading-[22px] text-ink">{APP_NAME}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t("language.choose")}, ${LANGUAGES[language].name}`}
              onPress={() => setPicking(true)}
              className="min-h-[48px] flex-row items-center gap-2 rounded-full border border-line bg-card px-4 active:opacity-70"
            >
              <Icon name="languages" size={18} />
              <Text className="font-strong text-[14px] leading-6 text-ink">{LANGUAGES[language].name}</Text>
            </Pressable>
          </View>
        }
        footer={
          <>
            {STEPS.map(({ text, icon, color, soft }, index) => (
              <Rise key={text} order={2 + index * 5}>
                <View className={`flex-row items-center gap-3 p-3 ${CARD}`}>
                  <View className={`h-11 w-11 items-center justify-center rounded-2xl ${soft}`}>
                    <Icon name={icon} color={color} />
                  </View>
                  <Text className="flex-1 font-strong text-[15px] leading-[22px] text-ink">{t(text)}</Text>
                </View>
              </Rise>
            ))}
            <View className="pt-2">
              <Button title={t("start.getStarted")} onPress={() => router.navigate("/handle")} />
            </View>
          </>
        }
      >
        <View className="flex-1 gap-4 pb-10">
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={1.2}
            // Other scripts need room above and below the letters, and longer words.
            className={`font-headline text-ink ${language === ENGLISH ? "text-[40px] leading-[46px] tracking-[-1.2px]" : "text-[32px] leading-[44px]"}`}
          >
            {t("start.sloganAi")}
            {"\n"}
            {t("start.sloganYou")}
          </Text>
          <Text className={`max-w-[320px] text-ink ${TYPE.body}`}>{t("start.text")}</Text>
        </View>
      </ScenePage>
      {picking ? <AppLanguageSheet onClose={() => setPicking(false)} /> : null}
    </View>
  );
}
