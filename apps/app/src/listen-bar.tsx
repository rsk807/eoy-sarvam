import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { TYPE } from "@/design";
import { audioSource } from "@/reading";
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

  const listened = status.duration > 0 ? status.currentTime / status.duration : 0;
  const progress = part === undefined ? 0 : (part + listened) / parts;

  return (
    <View className="flex-row items-center gap-2 rounded-[20px] border border-line bg-card px-3 py-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={status.playing ? "Pause" : "Listen with Bulbul"}
        hitSlop={6}
        onPress={toggle}
        className="h-9 w-9 items-center justify-center rounded-full bg-ink active:opacity-80"
      >
        {loading ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Icon name={status.playing ? "pause" : "play"} color="#FFFFFF" size={16} filled />
        )}
      </Pressable>
      <View className="flex-1 gap-1">
        <View className="flex-row items-center justify-between">
          <Text numberOfLines={1} className={`shrink text-ink ${TYPE.label}`}>
            {loading ? "Getting the audio ready" : "Listen with Bulbul"}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Speed ${speed}`}
            hitSlop={15}
            onPress={nextSpeed}
          >
            <Text className={`text-ink-soft ${TYPE.note}`} style={{ fontVariant: ["tabular-nums"] }}>
              {speed === 1 ? "1.0" : speed}x
            </Text>
          </Pressable>
        </View>
        <View className="h-1 overflow-hidden rounded-full bg-sand">
          <View className="h-full rounded-full bg-ink" style={{ width: `${progress * 100}%` }} />
        </View>
      </View>
      <View
        className="rounded-full border border-line bg-sand px-2 py-1"
        accessibilityLabel="Read in English"
      >
        <Text className={`text-ink ${TYPE.label}`}>EN</Text>
      </View>
    </View>
  );
}
