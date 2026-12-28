import { useTranslation } from "react-i18next";
import { Text, View, useWindowDimensions } from "react-native";

import { CoinPill } from "@/coins";
import { BackButton, TYPE, useGoBack } from "@/design";
import { messageOf } from "@/me";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { Pop } from "@/motion";
import { WATER_REWARD } from "@/rewards";
import { Button, ErrorText, SafeArea } from "@/ui";
import { useDrink, useGlassesText, useTargetGlasses } from "@/water";
import { WIDTH, screenPlace } from "@/water-float";
import { WaterScene, useWater } from "@/water-scene";

const TABULAR = { fontVariant: ["tabular-nums" as const] };

function Today({ me: { water } }: { me: Me }) {
  const { t } = useTranslation();
  const close = useGoBack();
  const target = useTargetGlasses();
  const glassesText = useGlassesText();
  const { drink, isPending, isSuccess, error } = useDrink();
  const { glasses, cap } = water;
  const left = Math.max(0, target - glasses);
  const screen = useWindowDimensions();
  const world = useWater(
    { glasses, filled: glasses / target },
    screenPlace((screen.height / screen.width) * WIDTH),
  );
  const add = () => {
    world.drop();
    drink();
  };
  return (
    <>
      <WaterScene world={world} />
      <SafeArea pointerEvents="box-none" className="flex-1 justify-between px-5 pb-6">
        <View pointerEvents="box-none">
          <View className="h-14 flex-row items-center">
            <BackButton onPress={close} />
          </View>
          <View accessible accessibilityLiveRegion="polite" className="items-center gap-0.5">
            <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`} style={TABULAR}>
              {t("home.glasses", { glasses, count: target })}
            </Text>
            <Text className={`text-ink ${TYPE.title}`} style={TABULAR}>
              {t("home.litersOf", { amount: glassesText(glasses), goal: glassesText(target) })}
            </Text>
            <Text className={`text-scene-soft ${TYPE.note}`} style={TABULAR}>
              {left > 0 ? t("home.glassesLeft", { left, amount: glassesText(left) }) : t("home.goalReached")}
            </Text>
          </View>
        </View>
        <View pointerEvents="box-none" className="gap-3">
          {isSuccess && glasses <= cap ? (
            <Pop key={glasses} className="self-center">
              <CoinPill currency="health" points={WATER_REWARD} />
            </Pop>
          ) : null}
          {error ? <ErrorText>{messageOf(error, t)}</ErrorText> : null}
          <Button title={t("home.addGlass")} icon="plus" busy={isPending} onPress={add} />
        </View>
      </SafeArea>
    </>
  );
}

/** Today's glasses float in the water as a number, and it rises with each one. */
export default function WaterScreen() {
  return (
    <View className="flex-1 bg-canvas">
      <MeGate>{(me) => <Today me={me} />}</MeGate>
    </View>
  );
}
