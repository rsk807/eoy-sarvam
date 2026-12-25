import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { getSecondsLeft, lockNow, openApp } from "@/blocker";
import { clockText, useEverySecond } from "@/time";
import { Button, Heading, Ring, SafeArea } from "@/ui";

export default function UnlockedScreen() {
  const router = useRouter();
  const { app, package: id } = useLocalSearchParams<{ app?: string; package?: string }>();
  const [total] = useState(getSecondsLeft);
  const secondsLeft = useEverySecond(getSecondsLeft);
  const over = secondsLeft <= 0;

  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-1 px-5 pb-4">
        <View className="flex-1 items-center justify-center gap-8">
          <Ring size={220} progress={total > 0 ? secondsLeft / total : 0}>
            <Text className="font-code text-4xl text-ink">{clockText(secondsLeft)}</Text>
            <Text className="font-body text-sm text-ink-soft">left</Text>
          </Ring>
          <View className="gap-2">
            <Heading className="text-center">{over ? "Time's up" : "Enjoy your break"}</Heading>
            <Text className="text-center font-body text-base text-ink-soft">
              {over ? "Your apps are blocked again." : "The clock only runs while a blocked app is open."}
            </Text>
          </View>
        </View>
        <View className="gap-3">
          {app && id && !over ? <Button title={`Open ${app}`} onPress={() => openApp(id)} /> : null}
          <Button title="Go to dashboard" kind="secondary" onPress={() => router.replace("/")} />
          {over ? null : (
            <Button
              title="Give it up and lock now"
              kind="quiet"
              onPress={async () => {
                await lockNow();
                router.replace("/");
              }}
            />
          )}
        </View>
      </View>
    </SafeArea>
  );
}
