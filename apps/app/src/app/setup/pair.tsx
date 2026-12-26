import { useMutation, useQuery } from "@tanstack/react-query";
import { setStringAsync } from "expo-clipboard";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { API_URL, api } from "@/api";
import { CARD, TYPE } from "@/design";
import { useMe } from "@/me";
import { EASE, MotionView } from "@/motion";
import { useSettings } from "@/settings";
import { SetupPage, SetupTitle, StepHeader } from "@/setup";
import { countdownText, useNow } from "@/time";
import { Button, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";

const DOTS = Array.from({ length: 10 }, (_, index) => index);

function Device({ icon, connected }: { icon: IconName; connected: boolean }) {
  return (
    <View
      className={`h-16 w-16 items-center justify-center rounded-[20px] border bg-card ${connected ? "border-good" : "border-line"}`}
    >
      <Icon name={icon} size={24} color={connected ? "good" : "ink"} />
    </View>
  );
}

/** A signal travels from the phone to the laptop, and becomes a solid line once they are paired. */
function Link({ connected }: { connected: boolean }) {
  const place = useSharedValue(-0.9);

  useEffect(() => {
    if (connected) {
      place.set(withTiming(0, { duration: 500, easing: EASE }));
    } else {
      place.set(-0.9);
      place.set(withRepeat(withTiming(0.9, { duration: 1800, easing: EASE }), -1));
    }
    return () => {
      cancelAnimation(place);
    };
  }, [place, connected]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: `${place.get() * 100}%` }] }));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="flex-row items-center gap-3 py-2"
    >
      <Device icon="smartphone" connected={connected} />
      <View className="h-1 flex-1 flex-row justify-between overflow-hidden rounded-full">
        {DOTS.map((dot) => (
          <View key={dot} className="h-1 w-1 rounded-full bg-line-deep" />
        ))}
        <MotionView
          style={style}
          className={`absolute inset-0 rounded-full ${connected ? "bg-good" : "bg-mind"}`}
        />
      </View>
      <Device icon="laptop" connected={connected} />
    </View>
  );
}

export default function PairScreen() {
  const router = useRouter();
  const { onboarded } = useSettings();
  const { data: me } = useMe(3000);
  const pairing = useQuery({
    queryKey: ["pairing-code"],
    queryFn: async () => {
      const response = await api["pairing-codes"].$post();
      if (response.status !== 201) {
        throw new Error(`/pairing-codes: ${response.status}`);
      }
      return response.json();
    },
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const copy = useMutation({ mutationFn: (text: string) => setStringAsync(text) });

  const secondsLeft = (new Date(pairing.data?.expiresAt ?? 0).getTime() - useNow()) / 1000;
  const expired = pairing.data !== undefined && secondsLeft <= 0;
  const code = expired ? undefined : pairing.data?.code;
  const command = code === undefined ? undefined : `npx -y ${API_URL}/h/${code}`;
  const laptop = me?.laptops.at(-1);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  return (
    <SetupPage>
      <StepHeader step={onboarded ? undefined : 2} onBack={goBack} />
      <SetupTitle title="Pair your laptop" text="So your phone knows when Claude is working" />

      <Link connected={laptop !== undefined} />

      <View className="gap-3">
        <View className={`min-h-[132px] items-center justify-center gap-1 p-5 ${CARD}`}>
          <Text className={`text-ink-soft ${TYPE.label}`}>Your code</Text>
          {code === undefined ? null : (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              className="font-code text-[44px] leading-[56px] text-ink"
              style={{ fontVariant: ["tabular-nums"] }}
              accessibilityLabel={code.split("").join(" ")}
            >
              {code.slice(0, 3)} {code.slice(3)}
            </Text>
          )}
          {pairing.isPending ? <ActivityIndicator colorClassName="accent-ink" /> : null}
          {code === undefined ? null : (
            <Text className={`text-ink-soft ${TYPE.note}`} style={{ fontVariant: ["tabular-nums"] }}>
              Expires in {countdownText(secondsLeft)}
            </Text>
          )}
          {expired || pairing.isError ? (
            <>
              <Text className={`text-ink-soft ${TYPE.note}`}>
                {expired ? "This code has expired" : "Couldn't get a code"}
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={pairing.isFetching}
                hitSlop={14}
                onPress={() => void pairing.refetch()}
              >
                <Text className={`text-mind ${TYPE.labelLarge}`}>Get a new code</Text>
              </Pressable>
            </>
          ) : null}
        </View>

        {command === undefined ? null : (
          <View className="gap-3 rounded-[20px] border border-line bg-night p-4">
            <View className="flex-row items-center justify-between gap-2">
              <Text className={`text-night-text ${TYPE.label}`}>Run this on your laptop</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy command"
                disabled={copy.isPending}
                hitSlop={12}
                onPress={() => copy.mutate(command)}
                className="flex-row items-center gap-1 rounded-full bg-night-card px-3 py-1 active:opacity-70"
              >
                <Icon name="copy" size={15} color="night-text" />
                <Text className={`text-night-text ${TYPE.label}`}>
                  {copy.variables === command && !copy.isError ? "Copied" : "Copy"}
                </Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="rounded-2xl bg-night-card"
              contentContainerStyle={{ minHeight: 48, alignItems: "center", paddingHorizontal: 12 }}
            >
              <Text selectable className={`text-night-text ${TYPE.code}`}>
                {command}
              </Text>
            </ScrollView>
          </View>
        )}
        {copy.isError ? <ErrorText>Could not copy it. Press and hold the command instead.</ErrorText> : null}
      </View>

      <View className="gap-3">
        <View
          accessibilityLiveRegion="polite"
          className={`flex-row items-center gap-2 self-center rounded-full px-4 py-2 ${laptop ? "bg-good-soft" : "bg-sand"}`}
        >
          <View className={`h-2 w-2 rounded-full ${laptop ? "bg-good" : "bg-ink-soft"}`} />
          <Text className={`${laptop ? "text-good" : "text-ink-soft"} ${TYPE.label}`}>
            {laptop ? `${laptop.name} connected` : "Waiting for your laptop"}
          </Text>
        </View>
        <Button
          title={onboarded ? "Done" : "Continue"}
          onPress={onboarded ? goBack : () => router.navigate("/setup/gym")}
        />
      </View>
    </SetupPage>
  );
}
