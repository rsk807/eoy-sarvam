import { NotificationFeedbackType, notificationAsync } from "expo-haptics";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { CatStage } from "@/cat-stage";
import { TYPE } from "@/design";
import { secondsLeft } from "@/easy-minutes";
import type { EasyTimer } from "@/easy-minutes";
import { TABULAR } from "@/player";
import { clockText, useNow } from "@/time";
import { Button, Ring } from "@/ui";

/** Counts down a few calm minutes. Nothing is lost by stopping it. */
export function EasyTimerStage({
  timer,
  room,
  going,
  over,
  step,
  onStop,
}: {
  timer: EasyTimer;
  /** The height that everything else on the screen needs. */
  room: number;
  /** What the cat says meanwhile, and at the end. */
  going: string;
  over: string;
  /** The one thing to do. */
  step?: string | undefined;
  onStop: () => void;
}) {
  const { t } = useTranslation();
  const left = secondsLeft(timer, useNow());
  const isOver = left === 0;
  const [wasOver] = useState(isOver);
  useEffect(() => {
    if (isOver && !wasOver) {
      void notificationAsync(NotificationFeedbackType.Success);
    }
  }, [isOver, wasOver]);
  return (
    <CatStage
      words={isOver ? over : going}
      pose={isOver ? { eyes: "happy", arm: "wave" } : { smile: false, arm: "down", tilt: -4 }}
      hops={isOver ? 1 : 0}
      room={room}
      view="timer"
    >
      <View className="items-center gap-3 px-5 py-4">
        <Ring size={116} width={8} progress={left / (timer.minutes * 60)} color="mind">
          <Text
            allowFontScaling={false}
            className="font-code text-[26px] leading-[32px] tracking-[-1px] text-ink"
            style={TABULAR}
          >
            {clockText(left)}
          </Text>
        </Ring>
        {step ? <Text className={`text-center text-ink ${TYPE.title}`}>{step}</Text> : null}
        {isOver ? null : <Button title={t("pause.stop")} kind="quiet" onPress={onStop} />}
      </View>
    </CatStage>
  );
}
