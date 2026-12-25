import { speak, stop } from "expo-speech";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { TYPE } from "@/design";
import { Icon } from "@/ui";

const SPEEDS = [1, 1.25, 1.5] as const;
/** The pace of an ordinary reading voice. */
const WORDS_PER_SECOND = 2.5;

/** Reads a short text aloud with the phone's own voice, which also works offline. */
export function SpeakBar({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "speaking" | "failed">("idle");
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const speaking = state === "speaking";
  const seconds = Math.round(text.split(/\s+/).length / WORDS_PER_SECOND / 5) * 5;

  useEffect(
    () => () => {
      void stop();
    },
    [],
  );

  const start = (rate: number) => {
    setState("speaking");
    speak(text, {
      language: "en",
      rate,
      onDone: () => setState("idle"),
      onError: () => setState("failed"),
    });
  };

  const toggle = async () => {
    if (speaking) {
      await stop();
      setState("idle");
    } else {
      start(speed);
    }
  };

  const nextSpeed = async () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1;
    setSpeed(next);
    if (speaking) {
      await stop();
      start(next);
    }
  };

  return (
    <View className="flex-row items-center gap-2 rounded-[20px] border border-line bg-card px-3 py-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={speaking ? "Stop" : "Listen to the summary"}
        hitSlop={6}
        onPress={toggle}
        className="h-9 w-9 items-center justify-center rounded-full bg-ink active:opacity-80"
      >
        <Icon name={speaking ? "square" : "play"} size={16} color="#FFFFFF" filled />
      </Pressable>
      <View className="flex-1">
        <Text className={`text-ink ${TYPE.label}`}>Listen to {seconds}s audio summary</Text>
        <Text accessibilityLiveRegion="polite" className="font-code-soft text-[11px] leading-4 text-ink-soft">
          {state === "failed"
            ? "Your phone has no voice for this"
            : speaking
              ? "Speaking now"
              : "Your phone's voice"}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Speed ${speed}`}
        hitSlop={12}
        onPress={nextSpeed}
        className="rounded-full bg-sand px-2 py-1"
      >
        <Text className="font-code-soft text-[11px] leading-4 text-ink-soft">
          {speed === 1 ? "1.0" : speed}x
        </Text>
      </Pressable>
    </View>
  );
}
