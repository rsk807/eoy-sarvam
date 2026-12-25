import { randomUUID } from "expo-crypto";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { AppLogo } from "@/app-logos";
import { messageOf, useEmergencyPass, useLogWater, useMe } from "@/me";
import { APPS } from "@/settings";
import { clockText, useNow } from "@/time";
import { Button, COINS, ErrorText, Icon, Logo, SafeArea } from "@/ui";

import twilight from "../../assets/alpine-twilight.jpg";

/** The blocker opens this screen with the name of the app it stopped. */
export default function BlockedScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ app?: string; package?: string; reason?: string }>();
  const { data: me } = useMe();
  const water = useLogWater();
  const emergency = useEmergencyPass();
  const app = params.app ?? "This app";
  const known = APPS.find(({ id, name }) => id === params.package || name === params.app);

  const since = me?.agent.since ? new Date(me.agent.since).getTime() : undefined;
  const now = useNow();
  const elapsed = since === undefined ? 0 : (now - since) / 1000;
  const problem = water.error ?? emergency.error;
  const target = { app, ...(params.package ? { package: params.package } : null) };

  return (
    <View className="flex-1 bg-night">
      <Image
        source={twilight}
        contentFit="cover"
        style={{ position: "absolute", inset: 0 }}
        accessible={false}
      />
      {/* Keeps the text readable over the bright part of the sky. */}
      <View className="absolute inset-0 bg-night/45" />
      <SafeArea edges={["top"]} className="flex-1">
        <View className="flex-1 items-center justify-center gap-5 px-6">
          <View className="h-60 w-60 items-center justify-center rounded-full border border-white/25 bg-white/15">
            <View className="h-44 w-44 items-center justify-center gap-2 rounded-full border border-white/30 bg-white/20">
              <Logo size={40} />
              {me?.agent.working ? (
                <Text className="font-code text-3xl text-white">{clockText(elapsed)}</Text>
              ) : (
                <Text className="font-headline text-2xl text-white">Not yet</Text>
              )}
            </View>
          </View>
          <View className="items-center gap-3">
            {known ? <AppLogo id={known.id} size={40} /> : null}
            <Text className="text-center font-headline text-2xl text-white">
              {params.reason === "expired" ? "Time's up" : `${app} is blocked`}
            </Text>
          </View>
          <Text className="text-center font-body text-base text-white/80">
            {me?.agent.working
              ? "Your agent is working, so minutes cost double."
              : "Do one small thing first."}
          </Text>
        </View>
      </SafeArea>

      <SafeArea edges={["bottom"]} className="rounded-t-3xl bg-card">
        <View className="gap-3 px-5 pb-4 pt-5">
          <Pressable
            accessibilityRole="button"
            disabled={water.isPending}
            onPress={() => water.mutate(randomUUID())}
            className="h-14 flex-row items-center gap-3 rounded-2xl border border-line bg-canvas px-4 active:opacity-80"
          >
            <Icon name={COINS.health.icon} color={COINS.health.color} />
            <Text className="flex-1 font-strong text-base text-ink">I drank a glass of water</Text>
            <Text className="font-code text-base text-health">
              {me && me.water.glasses >= me.water.cap ? "Done today" : "+1"}
            </Text>
          </Pressable>
          <Button
            title="Read a chapter for 2 Mind"
            icon="book-open"
            kind="secondary"
            onPress={() => router.push("/read")}
          />
          {problem ? <ErrorText>{messageOf(problem)}</ErrorText> : null}
          <Button
            title="Buy time"
            icon="lock-open"
            onPress={() => router.push({ pathname: "/buy", params: target })}
          />
          {me?.emergencyPass ? (
            <Button
              title="Emergency: 2 free minutes, once a day"
              kind="quiet"
              busy={emergency.isPending}
              onPress={() =>
                emergency.mutate(undefined, {
                  onSuccess: () => router.replace({ pathname: "/unlocked", params: target }),
                })
              }
            />
          ) : null}
        </View>
      </SafeArea>
    </View>
  );
}
