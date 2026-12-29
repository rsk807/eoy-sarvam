import { ImpactFeedbackStyle, NotificationFeedbackType, impactAsync, notificationAsync } from "expo-haptics";
import { useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, Text, View } from "react-native";
import { Keyframe, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getSecondsLeft } from "@/blocker";
import { BREAKS, KINDS, canPayWith, longestBreak, pickCoins } from "@/break-price";
import type { BreakMinutes } from "@/break-price";
import { BuyButton } from "@/buy-button";
import { ChaiGlass, FULL } from "@/chai-art";
import { GlassChoice, Purse } from "@/chai-stall";
import { TYPE } from "@/design";
import { CURRENCIES, messageOf, useBuyTime } from "@/me";
import type { Currency, Me } from "@/me";
import { EASE, MotionView, useGrow } from "@/motion";
import { TABULAR } from "@/player";
import { useSettings } from "@/settings";
import { clockText, useEverySecond } from "@/time";
import { useStop } from "@/tour-stops";
import { Button, ErrorText, Icon } from "@/ui";

const LONGEST_SECONDS = BREAKS[1] * 60;
/** From the top of the screen to the menu, without the status bar. */
const MENU_TOP = 72;

const unfold = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.86 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: EASE },
}).duration(220);

/** Buys a break without leaving the page. */
function ChaiMenu({ me, secondsLeft, onClose }: { me: Me; secondsLeft: number; onClose: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const buy = useBuyTime();
  const [minutes, setMinutes] = useState<BreakMinutes>(BREAKS[0]);
  const [picked, setPicked] = useState<Array<Currency>>([]);
  const full = useSharedValue(FULL);

  const short = longestBreak(me) === undefined;
  const pair = pickCoins(me, BREAKS[0], picked);
  const coins = pickCoins(me, minutes, pair);
  const cost = coins.map((currency) => ({ currency, amount: me.prices[currency] }));

  const leaveTo = (to: Href) => {
    onClose();
    router.navigate(to);
  };
  const pay = () => {
    buy.mutate(
      { minutes, coins, expectedCost: cost.reduce((sum, { amount }) => sum + amount, 0) },
      {
        // The glass at the top of the page then shows the break.
        onSuccess: () => {
          void notificationAsync(NotificationFeedbackType.Success);
          onClose();
        },
      },
    );
  };

  const title =
    secondsLeft > 0
      ? t("common.timeLeft", { time: clockText(secondsLeft) })
      : t(short ? "blocking.notEnough" : "blocking.whichChai");
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("common.close")}
        className="absolute inset-0 bg-scrim"
        onPress={onClose}
      />
      <MotionView
        entering={unfold}
        accessibilityViewIsModal
        className="absolute right-3 w-[316px] max-w-[94%] gap-3 rounded-[28px] border border-line bg-canvas p-4"
        style={{ top: top + MENU_TOP, transformOrigin: "top right" }}
      >
        <Pressable
          accessibilityRole={secondsLeft > 0 ? "button" : "header"}
          accessibilityHint={secondsLeft > 0 ? t("home.showsBreak") : undefined}
          disabled={secondsLeft <= 0}
          onPress={() => leaveTo("/unlocked")}
          className="min-h-[32px] flex-row items-center justify-center gap-2 active:opacity-60"
        >
          <Text className={`text-center text-ink ${TYPE.headline}`} style={TABULAR}>
            {title}
          </Text>
          {secondsLeft > 0 ? <Icon name="arrow-right" size={18} color="ink-soft" /> : null}
        </Pressable>
        {short ? (
          <>
            <Text className={`text-center text-ink-soft ${TYPE.body}`}>
              {t("blocking.notEnoughNote", { amount: KINDS[BREAKS[0]] })}
            </Text>
            <Button title={t("blocking.earnFirst")} onPress={() => leaveTo("/quick-add")} />
          </>
        ) : (
          <View className="flex-row gap-2">
            {BREAKS.map((length) => (
              <View
                key={length}
                className={`flex-1 rounded-[20px] border-2 pb-3 pt-2 ${length === minutes ? "border-ink bg-card" : "border-line"}`}
              >
                <GlassChoice
                  me={me}
                  order={{ minutes: length, coins: pickCoins(me, length, pair) }}
                  level={full}
                  busy={buy.isPending}
                  onPress={() => {
                    void impactAsync(ImpactFeedbackStyle.Light);
                    setMinutes(length);
                  }}
                />
              </View>
            ))}
          </View>
        )}
        <View className="h-[104px]">
          <Purse
            me={me}
            used={short ? [] : coins}
            spent={[]}
            onPick={(coin) => {
              if (!pair.includes(coin)) {
                setPicked([...pair.slice(1), coin]);
              }
            }}
            onEarn={leaveTo}
          />
        </View>
        {buy.isError ? <ErrorText>{messageOf(buy.error, t)}</ErrorText> : null}
        {short ? null : <BuyButton cost={cost} busy={buy.isPending} onPress={pay} />}
      </MotionView>
    </Modal>
  );
}

/**
 * A glass that fills with every kind of coin they can pay with: two are a cutting, and three a full glass.
 * During a break it shows how much is left.
 */
export function ChaiButton({ me }: { me: Me }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const secondsLeft = useEverySecond(getSecondsLeft);
  const heldBreak = useSettings((settings) => settings.heldBreak);
  const onBreak = secondsLeft > 0;
  const kinds = CURRENCIES.filter((coin) => canPayWith(me, coin)).length;
  const part = onBreak ? secondsLeft / LONGEST_SECONDS : kinds / KINDS[BREAKS[1]];
  const level = useGrow(Math.min(1, part) * FULL);
  const time = t("common.timeLeft", { time: clockText(secondsLeft) });
  return (
    <>
      <Pressable
        ref={useStop("chai")}
        accessibilityRole="button"
        accessibilityLabel={onBreak ? `${time}. ${t("blocking.buyMore")}` : t("home.buyBreak")}
        hitSlop={2}
        // A friend's challenge holds the break, and more time would be a way around it.
        onPress={() => (heldBreak ? router.navigate(`/challenge/${heldBreak.id}`) : setOpen(true))}
        className={`h-11 w-11 items-center justify-center rounded-full border active:opacity-70 ${onBreak ? "border-wood-deep bg-wood" : "border-line bg-card"}`}
      >
        <ChaiGlass width={20} height={24} level={level} />
      </Pressable>
      {open ? <ChaiMenu me={me} secondsLeft={secondsLeft} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
