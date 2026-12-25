import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useBlockedApp, useFocusClock } from "@/blocked-app";
import { LogoTile } from "@/design";
import { FlatButton } from "@/flat-button";
import { messageOf, useEmergencyPass, useMe } from "@/me";
import type { Currency } from "@/me";
import { CALL_REWARD, GYM_REWARD, READING_REWARD, WATER_REWARD } from "@/rewards";
import { Button, COINS, ErrorText, Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";
import { useDrink } from "@/water";

import twilight from "../../assets/alpine-twilight.jpg";

/** Keeps the title readable over the sky. */
function TopShade() {
  return (
    <View pointerEvents="none" className="absolute inset-x-0 top-0 h-28">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#111318" stopOpacity={0.45} />
            <Stop offset="1" stopColor="#111318" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#shade)" />
      </Svg>
    </View>
  );
}

function HeaderTile({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      className="h-10 w-10 items-center justify-center rounded-xl border border-line bg-card active:opacity-80"
    >
      <Icon name={icon} />
    </Pressable>
  );
}

function TaskChip({
  currency,
  title,
  reward,
  label,
  disabled = false,
  onPress,
}: {
  currency: Currency;
  title: string;
  reward: string;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const coin = COINS[currency];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={5}
      onPress={onPress}
      className={`min-h-[38px] flex-1 flex-row items-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2 active:opacity-80 ${disabled ? "opacity-50" : ""}`}
    >
      <Icon name={coin.icon} size={16} color={coin.color} />
      <Text className="flex-1 font-strong text-[12px] leading-4 text-ink">{title}</Text>
      <Text className={`font-code text-[12px] leading-4 ${coin.text}`}>{reward}</Text>
    </Pressable>
  );
}

function FocusRing({ small, children }: { small: boolean; children: ReactNode }) {
  return (
    <View
      className={`${small ? "h-48 w-48" : "h-64 w-64"} items-center justify-center rounded-full border border-white/25 bg-white/15`}
    >
      <View
        className={`${small ? "h-36 w-36" : "h-44 w-44"} items-center justify-center gap-1.5 rounded-full border border-white/30 bg-white/20`}
      >
        <LogoTile size={36} radius={8} />
        {children}
      </View>
    </View>
  );
}

/** The blocker opens this screen with the name of the app it stopped. */
export default function BlockedScreen() {
  const router = useRouter();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const { name, guarded, guardedText, target } = useBlockedApp();
  const { data: me } = useMe();
  const clock = useFocusClock(me);
  const water = useDrink();
  const emergency = useEmergencyPass();

  // The panel below leaves little room for the ring on a short phone.
  const small = useWindowDimensions().height < 860;

  const problem = water.error ?? emergency.error;
  const waterDone = me !== undefined && me.water.glasses >= me.water.cap;
  const paused = `${name ?? guardedText} paused`;
  const status =
    reason === "expired" ? `Time's up · ${paused}` : clock ? `${paused} · Claude Code working` : paused;
  const goHome = () => router.replace("/");

  return (
    <View className="flex-1 bg-night">
      <StatusBar style="light" />
      <View className="flex-1">
        {/* Reaches behind the rounded corners of the panel below. */}
        <Image
          source={twilight}
          contentFit="cover"
          style={{ position: "absolute", top: 0, right: 0, bottom: -24, left: 0 }}
          accessible={false}
        />
        <TopShade />
        <SafeArea edges={["top"]} className="flex-1">
          <View className="flex-row items-center justify-between px-5 pt-6">
            <HeaderTile icon="x" label="Close blocker" onPress={goHome} />
            <Text accessibilityRole="header" className="font-headline text-[18px] leading-7 text-white">
              Screen Blocker
            </Text>
            <HeaderTile
              icon="shield"
              label="Guarded apps"
              onPress={() => router.navigate("/settings/apps")}
            />
          </View>
          <View className="flex-1 items-center justify-center gap-4 px-5 py-4">
            <FocusRing small={small}>
              {clock ? (
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1}
                  className={`font-code text-white ${small ? "text-[26px] leading-[32px]" : "text-[36px] leading-[40px]"}`}
                >
                  {clock}
                </Text>
              ) : (
                <Text
                  maxFontSizeMultiplier={1.2}
                  className={`font-headline text-white ${small ? "text-[22px] leading-7" : "text-[28px] leading-9"}`}
                >
                  Not yet
                </Text>
              )}
            </FocusRing>
            <View className="rounded-full border border-line bg-card/95 px-3.5 py-1">
              <Text className="text-center font-strong text-[12px] leading-4 text-ink">{status}</Text>
            </View>
          </View>
        </SafeArea>
      </View>

      <SafeArea edges={["bottom"]} className="rounded-t-3xl border-t border-line bg-card">
        <View className="gap-4 px-5 pb-6 pt-5">
          <View className="flex-row items-center justify-between">
            <Text accessibilityRole="header" className="font-headline text-[16px] leading-6 text-ink">
              Blocking Session · {guardedText}
            </Text>
            <View className="rounded-full border border-mind/25 bg-mind-soft px-2.5 py-0.5">
              <Text className="font-code text-[11px] leading-4 text-mind">
                {guarded > 0 ? "Active" : "Off"}
              </Text>
            </View>
          </View>

          <View className="gap-2.5">
            <View className="flex-row gap-2.5">
              <TaskChip
                currency="mind"
                title="Read"
                reward={`+${READING_REWARD}`}
                label={`Read a chapter for ${READING_REWARD} Mind`}
                onPress={() => router.navigate("/read")}
              />
              <TaskChip
                currency="health"
                title="Water"
                reward={waterDone ? "Done" : `+${WATER_REWARD}`}
                label="I drank a glass of water"
                disabled={water.isPending}
                onPress={() => water.drink()}
              />
            </View>
            <View className="flex-row gap-2.5">
              <TaskChip
                currency="strength"
                title="Gym"
                reward={`+${GYM_REWARD}`}
                label={`Work out for ${GYM_REWARD} Strength`}
                onPress={() => router.navigate("/gym")}
              />
              <TaskChip
                currency="charisma"
                title="Call"
                reward={`+${CALL_REWARD}`}
                label={`Call family for ${CALL_REWARD} Charisma`}
                onPress={() => router.navigate("/call")}
              />
            </View>
          </View>

          {problem ? <ErrorText>{messageOf(problem)}</ErrorText> : null}

          <View className="gap-2.5 pt-1">
            <FlatButton
              title="Buy Time (Unlock)"
              onPress={() => router.navigate({ pathname: "/buy", params: target })}
            />
            <FlatButton title="Back to Work" kind="muted" onPress={goHome} />
            {me?.emergencyPass ? (
              <Button
                title="Emergency: 2 free minutes"
                kind="quiet"
                busy={emergency.isPending}
                onPress={() =>
                  emergency.mutate(undefined, {
                    onSuccess: () =>
                      router.replace({
                        pathname: "/unlocked",
                        params: { ...target, receipt: "Emergency pass used" },
                      }),
                  })
                }
              />
            ) : null}
          </View>
        </View>
      </SafeArea>
    </View>
  );
}
