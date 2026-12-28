import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import type { ColorName } from "@/colors";
import { CARD, LogoTile, TYPE } from "@/design";
import { useMe } from "@/me";
import { Rise } from "@/motion";
import { ScenePage } from "@/scene";
import { APPS, useSettings } from "@/settings";
import { Button, Icon } from "@/ui";
import type { IconName } from "@/ui";
import { waterGoal } from "@/water-goal";

function SummaryRow({
  order,
  icon,
  color,
  soft,
  text,
  done,
}: {
  order: number;
  icon: IconName;
  color: ColorName;
  soft: string;
  text: string;
  done: boolean;
}) {
  return (
    <Rise order={order}>
      <View
        className={`min-h-[60px] flex-row items-center gap-3 py-2 ${order > 0 ? "border-t border-line" : ""}`}
      >
        <View className={`h-11 w-11 items-center justify-center rounded-2xl ${soft}`}>
          <Icon name={icon} color={color} />
        </View>
        <Text className="flex-1 font-strong text-[15px] leading-[22px] text-ink">{text}</Text>
        {done ? <Icon name="check" size={18} color="good" /> : null}
      </View>
    </Rise>
  );
}

export default function ReadyScreen() {
  const { t } = useTranslation();
  const { data: me } = useMe();
  const router = useRouter();
  const gym = useSettings((settings) => settings.gym);
  const waterLiters = useSettings((settings) => settings.waterLiters);
  const laptop = me?.laptops.at(-1);
  return (
    <ScenePage
      climbed={0.65}
      header={null}
      footer={
        <>
          <View className={`px-4 py-1 ${CARD}`}>
            <SummaryRow
              order={0}
              icon="padlock"
              color="ink"
              soft="bg-sand"
              text={t("common.appsLocked", { count: APPS.length })}
              done
            />
            <SummaryRow
              order={3}
              icon="water"
              color="health"
              soft="bg-health-soft"
              text={
                gym
                  ? t("setup.waterADay", { liters: waterGoal(gym.weight, undefined, waterLiters).liters })
                  : t("setup.drinkWater", { coin: t("coins.health") })
              }
              done={gym !== undefined}
            />
            <SummaryRow
              order={6}
              icon="laptop"
              color={laptop ? "good" : "ink-soft"}
              soft={laptop ? "bg-good-soft" : "bg-sand"}
              text={laptop ? t("common.connected", { name: laptop.name }) : t("setup.noLaptop")}
              done={laptop !== undefined}
            />
          </View>
          <Button
            title={t("practice.title")}
            trailingIcon="arrow-right"
            onPress={() => router.navigate("/setup/how-it-works")}
          />
        </>
      }
    >
      <View className="items-center gap-1">
        <LogoTile size={96} radius={24} />
        <Text accessibilityRole="header" className={`mt-6 text-center text-ink ${TYPE.headlineLarge}`}>
          {t("setup.readyTitle")}
        </Text>
        <Text className={`text-center text-scene-soft ${TYPE.body}`}>{t("setup.readyNote")}</Text>
      </View>
    </ScenePage>
  );
}
