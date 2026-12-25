import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { audioSource } from "@/reading";
import { clockText } from "@/time";
import { Icon } from "@/ui";

const SPEEDS = [1, 1.25, 1.5] as const;

/** Plays the chapter part by part. Nothing is made or downloaded until the first tap. */
export function ListenBar({ id, parts }: { id: string; parts: number }) {
  const [part, setPart] = useState<number>();
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const started = part !== undefined;
  const loading = started && !status.isLoaded;

  const playPart = (next: number) => {
    setPart(next);
    player.replace(audioSource(id, next));
    player.setPlaybackRate(speed);
    player.play();
  };

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true });
  }, []);

  useEffect(() => {
    const subscription = player.addListener("playbackStatusUpdate", ({ didJustFinish }) => {
      if (didJustFinish && part !== undefined && part + 1 < parts) {
        const next = part + 1;
        setPart(next);
        player.replace(audioSource(id, next));
        player.setPlaybackRate(speed);
        player.play();
      }
    });
    return () => subscription.remove();
  }, [player, part, parts, id, speed]);

  const toggle = () => {
    if (part === undefined) {
      playPart(0);
    } else if (status.playing) {
      player.pause();
    } else if (status.didJustFinish) {
      playPart(0);
    } else {
      player.play();
    }
  };

  const nextSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1;
    setSpeed(next);
    player.setPlaybackRate(next);
  };

  return (
    <View className="flex-row items-center gap-3 rounded-full border border-line bg-card p-2 pr-4">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={status.playing ? "Pause" : "Listen to this chapter"}
        onPress={toggle}
        className="h-11 w-11 items-center justify-center rounded-full bg-ink active:opacity-80"
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Icon name={status.playing ? "pause" : "play-arrow"} color="#FFFFFF" size={24} />
        )}
      </Pressable>
      <View className="flex-1">
        <Text className="font-strong text-sm text-ink">
          {loading ? "Getting the audio ready" : "Listen, read by Sarvam Bulbul"}
        </Text>
        {started && !loading ? (
          <Text className="font-body text-xs text-ink-soft">
            Part {part + 1} of {parts} · {clockText(status.currentTime)}
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Speed ${speed}`}
        hitSlop={12}
        onPress={nextSpeed}
      >
        <Text className="font-code text-sm text-ink">{speed}x</Text>
      </Pressable>
    </View>
  );
}
