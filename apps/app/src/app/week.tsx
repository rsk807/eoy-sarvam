import { useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import type { HostInstance } from "react-native";

import { getSecondsLeft, readPermissions } from "@/blocker";
import { RoundButton, TYPE, useGoBack } from "@/design";
import { messageOf, useMe } from "@/me";
import { QueryGate } from "@/me-gate";
import { Segmented } from "@/segmented";
import { useSettings } from "@/settings";
import { SwitchTrack } from "@/switch-row";
import { useEverySecond } from "@/time";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";
import { usePicture, useWeek } from "@/week";
import { SHAPES } from "@/week-art";
import type { Shape } from "@/week-art";
import { WeekCard, widthIn } from "@/week-card";
import { designOf } from "@/week-designs";
import type { Week } from "@/week-numbers";

const WIDEST = 285;

function UsernameSwitch() {
  const { t } = useTranslation();
  const { showUsername, setShowUsername } = useSettings();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={t("week.showUsername")}
      accessibilityState={{ checked: showUsername }}
      onPress={() => setShowUsername(!showUsername)}
      className="min-h-12 shrink flex-row items-center gap-3 active:opacity-80"
    >
      <Text className="shrink font-strong text-[14px] leading-5 text-ink">{t("week.showUsername")}</Text>
      <SwitchTrack on={showUsername} />
    </Pressable>
  );
}

/** Says before they share that Instagram gets no exception. */
function InstagramNote() {
  const { t } = useTranslation();
  const secondsLeft = useEverySecond(getSecondsLeft);
  const { data: granted } = useQuery({
    queryKey: ["permissions"],
    queryFn: readPermissions,
    subscribed: useIsFocused(),
  });
  // Without these nothing is blocked.
  if (!granted?.usage || !granted.overlay) {
    return null;
  }
  const onBreak = secondsLeft > 0;
  return (
    <View className="flex-row items-center justify-center gap-3 px-4">
      <Icon name={onBreak ? "timer" : "padlock"} size={18} color="ink-soft" />
      <Text className={`shrink text-ink-soft ${TYPE.note}`}>
        {t(onBreak ? "week.onBreak" : "week.locked")}
      </Text>
    </View>
  );
}

function Loaded({ week }: { week: Week }) {
  const { t } = useTranslation();
  const { data: me } = useMe();
  const { showUsername, setOpenedWeek } = useSettings();
  const card = useRef<HostInstance>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [space, setSpace] = useState<{ width: number; height: number }>();
  const [shape, setShape] = useState<Shape>("story");
  const { from, userId } = week;
  // Only a photo takes time to load. A drawing is there as soon as the card is.
  const picture = usePicture(card, shape, isLoaded || !designOf(userId, from).photo);
  const width = space && Math.min(WIDEST, widthIn(space, shape));
  useEffect(() => setOpenedWeek(from), [setOpenedWeek, from]);

  return (
    <View className="flex-1 gap-4 pb-4">
      <View
        className="flex-1 items-center justify-center"
        onLayout={({ nativeEvent }) => setSpace(nativeEvent.layout)}
      >
        {width ? (
          <View className="overflow-hidden rounded-[20px] border border-line">
            <WeekCard
              ref={card}
              week={week}
              shape={shape}
              username={showUsername ? me?.username : undefined}
              width={width - 2}
              onLoad={() => setIsLoaded(true)}
            />
          </View>
        ) : null}
      </View>
      <Segmented
        label={t("week.shape")}
        options={SHAPES.map((id) => ({ id, label: t(`week.${id}`) }))}
        value={shape}
        onChange={(next) => {
          picture.reset();
          setShape(next);
        }}
      />
      <InstagramNote />
      {picture.error ? <ErrorText>{messageOf(picture.error, t)}</ErrorText> : null}
      {picture.isSuccess && picture.variables === "save" ? (
        <Text accessibilityLiveRegion="polite" className={`text-center text-ink ${TYPE.note}`}>
          {t("week.saved")}
        </Text>
      ) : null}
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Button
            title={t("week.share")}
            disabled={picture.isPending}
            onPress={() => picture.start("share")}
          />
        </View>
        <View className="flex-1">
          <Button
            title={t("week.savePicture")}
            kind="secondary"
            disabled={picture.isPending}
            onPress={() => picture.start("save")}
          />
        </View>
      </View>
    </View>
  );
}

export default function WeekScreen() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const query = useWeek();
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-1 gap-3 px-5 pt-3">
        <View className="flex-row items-center justify-between gap-4">
          <RoundButton icon="arrow-left" label={t("common.back")} onPress={goBack} />
          {query.data?.week ? <UsernameSwitch /> : null}
        </View>
        <QueryGate query={query}>
          {({ week }) =>
            week ? (
              <Loaded week={week} />
            ) : (
              <View className="flex-1 items-center justify-center gap-4 p-8">
                <Icon name="person-cycling" size={48} color="ink-soft" />
                <Text className={`text-center text-ink ${TYPE.headline}`}>{t("week.firstCard")}</Text>
              </View>
            )
          }
        </QueryGate>
      </View>
    </SafeArea>
  );
}
