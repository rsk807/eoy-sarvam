import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text, View, useWindowDimensions } from "react-native";
import { interpolate, useAnimatedStyle } from "react-native-reanimated";
import { useUniwind } from "uniwind";

import { CardDoor, useCardDoor } from "@/card-door";
import type { Rect } from "@/card-door";
import { CoinPill } from "@/coins";
import { BackButton, TYPE, useGoBack } from "@/design";
import { messageOf } from "@/me";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { MotionView, Pop } from "@/motion";
import { WATER_REWARD } from "@/rewards";
import { SlideButton } from "@/slide-button";
import { ErrorText, SafeArea } from "@/ui";
import { useDrink, useGlassWait, useGlassesText, useTargetGlasses } from "@/water";
import { WIDTH, cardPlace, screenPlace } from "@/water-float";
import { WaterScene, useWater } from "@/water-scene";

const TABULAR = { fontVariant: ["tabular-nums" as const] };

/** The card on Home that was tapped. Undefined when the screen was opened in another way. */
const useCard = (): Rect | undefined => {
  const params = useLocalSearchParams<Record<keyof Rect, string>>();
  const card = {
    x: Number(params.x),
    y: Number(params.y),
    width: Number(params.width),
    height: Number(params.height),
  };
  return Object.values(card).every((value) => Number.isFinite(value)) && card.width > 0 ? card : undefined;
};

/** Apart from the rest of the screen, because it changes every second while it waits. */
function AddGlass({ busy, onAdd }: { busy: boolean; onAdd: () => void }) {
  const { t } = useTranslation();
  const wait = useGlassWait();
  return (
    <SlideButton
      title={t("home.slideGlass")}
      label={t("home.addGlass")}
      icon="glass-water"
      busy={busy}
      wait={wait && { text: t("home.nextGlass", { time: wait.clock }), part: wait.part }}
      onSlide={onAdd}
    />
  );
}

function Today({ me: { water } }: { me: Me }) {
  const { t } = useTranslation();
  const card = useCard();
  const door = useCardDoor(useGoBack());
  const target = useTargetGlasses();
  const glassesText = useGlassesText();
  const { drink, isPending, isSuccess, error } = useDrink();
  const { glasses, cap } = water;
  const left = Math.max(0, target - glasses);
  const dark = useUniwind().theme === "dark";
  const screen = useWindowDimensions();
  const world = useWater(
    { glasses, filled: glasses / target },
    card && !door.isOpen ? cardPlace(card, dark) : screenPlace((screen.height / screen.width) * WIDTH),
  );
  const { progress } = door;
  const controls = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.5, 1], [0, 1], "clamp"),
  }));
  const add = () => {
    world.drop();
    drink();
  };
  return (
    <>
      <CardDoor door={door} from={card}>
        <WaterScene world={world} onReady={door.open} />
      </CardDoor>
      <MotionView pointerEvents="box-none" className="flex-1" style={controls}>
        <SafeArea pointerEvents="box-none" className="flex-1 justify-between px-5 pb-6">
          <View pointerEvents="box-none">
            <View className="h-14 flex-row items-center">
              <BackButton onPress={door.close} />
            </View>
            <View accessible accessibilityLiveRegion="polite" className="items-center gap-0.5">
              <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`} style={TABULAR}>
                {t("home.glasses", { glasses, count: target })}
              </Text>
              <Text className={`text-ink ${TYPE.title}`} style={TABULAR}>
                {t("home.litersOf", { amount: glassesText(glasses), goal: glassesText(target) })}
              </Text>
              <Text className={`text-scene-soft ${TYPE.note}`} style={TABULAR}>
                {left > 0
                  ? t("home.glassesLeft", { left, amount: glassesText(left) })
                  : t("home.goalReached")}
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
            <AddGlass busy={isPending} onAdd={add} />
          </View>
        </SafeArea>
      </MotionView>
    </>
  );
}

/** Today's glasses float in the water as a number, and it rises with each one. */
export default function WaterScreen() {
  return (
    <View className="flex-1">
      <MeGate>{(me) => <Today me={me} />}</MeGate>
    </View>
  );
}
