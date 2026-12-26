import { audioParts } from "@playcosi/api/text";
import { useMutation } from "@tanstack/react-query";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { TYPE } from "@/design";
import { LANGUAGES } from "@/languages";
import type { Language } from "@/languages";
import { messageOf } from "@/me";
import { audioSource, prepareAudio } from "@/reading";
import { ErrorText, Icon } from "@/ui";

const SPEEDS = [1, 1.25, 1.5] as const;

/** The paragraph being read aloud, for a part and how much of it was heard, from 0 to 1. */
const spokenParagraph = (paragraphs: Array<string>, part: number, heard: number) => {
  const texts = audioParts(paragraphs);
  const before = texts.slice(0, part).reduce((sum, text) => sum + text.length + 1, 0);
  const position = before + heard * (texts[part]?.length ?? 0);
  let end = 0;
  return paragraphs.findIndex((paragraph) => {
    end += paragraph.length + 1;
    return position < end;
  });
};

/** Plays the chapter part by part. Nothing is made or downloaded until the first tap. */
export function ListenBar({
  id,
  language,
  parts,
  paragraphs,
  onSpeak,
  onPickLanguage,
}: {
  id: string;
  language: Language;
  parts: number;
  paragraphs: Array<string>;
  /** Gets the paragraph being read aloud, and undefined while it is quiet. */
  onSpeak: (paragraph: number | undefined) => void;
  onPickLanguage: () => void;
}) {
  const { t } = useTranslation();
  const [part, setPart] = useState<number>();
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  // The player keeps quiet about failures, so each part is asked for first and played once it is ready.
  const prepare = useMutation({ mutationFn: (next: number) => prepareAudio(id, language, next) });
  const loading = prepare.isPending || (prepare.isSuccess && !status.isLoaded);

  const playPart = (next: number) => {
    setPart(next);
    prepare.mutate(next, {
      onSuccess: () => {
        player.replace(audioSource(id, language, next));
        player.setPlaybackRate(speed);
        player.play();
      },
    });
  };

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true });
  }, []);

  const playNext = useEffectEvent(() => {
    if (part !== undefined && part + 1 < parts) {
      playPart(part + 1);
    }
  });
  useEffect(() => {
    const subscription = player.addListener("playbackStatusUpdate", ({ didJustFinish }) => {
      if (didJustFinish) {
        playNext();
      }
    });
    return () => subscription.remove();
  }, [player]);

  const toggle = () => {
    if (loading) {
      return;
    }
    if (part === undefined || prepare.isError) {
      playPart(part ?? 0);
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
  const speaking =
    part !== undefined && status.playing ? spokenParagraph(paragraphs, part, listened) : undefined;
  const report = useEffectEvent(onSpeak);
  useEffect(() => {
    report(speaking);
  }, [speaking]);
  const progress = part === undefined ? 0 : (part + listened) / parts;

  return (
    <View className="gap-2">
      {prepare.isError ? <ErrorText>{messageOf(prepare.error, t)}</ErrorText> : null}
      <View className="flex-row items-center gap-2 rounded-[20px] border border-line bg-card px-3 py-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(status.playing ? "reader.pause" : "reader.listen")}
          hitSlop={6}
          onPress={toggle}
          className="h-9 w-9 items-center justify-center rounded-full bg-ink active:opacity-80"
        >
          {loading ? (
            <ActivityIndicator size="small" colorClassName="accent-on-ink" />
          ) : (
            <Icon name={status.playing ? "pause" : "play"} color="on-ink" size={16} />
          )}
        </Pressable>
        <View className="flex-1 gap-1">
          <View className="flex-row items-center justify-between">
            <Text numberOfLines={2} className={`shrink text-ink ${TYPE.label}`}>
              {t(loading ? "reader.gettingAudio" : "reader.listen")}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("reader.speed", { speed })}
              hitSlop={15}
              onPress={nextSpeed}
            >
              <Text className={`text-ink-soft ${TYPE.note}`} style={{ fontVariant: ["tabular-nums"] }}>
                {`${speed === 1 ? "1.0" : speed}x`}
              </Text>
            </Pressable>
          </View>
          <View className="h-1 overflow-hidden rounded-full bg-sand">
            <View className="h-full rounded-full bg-ink" style={{ width: `${progress * 100}%` }} />
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("reader.languageLabel", { language: LANGUAGES[language].name })}
          hitSlop={{ top: 12, bottom: 12, left: 4, right: 12 }}
          onPress={onPickLanguage}
          className="flex-row items-center gap-1 rounded-full border border-line bg-sand px-2 py-1 active:opacity-70"
        >
          <Icon name="languages" size={14} />
          <Text className={`text-ink ${TYPE.label}`}>{LANGUAGES[language].short}</Text>
        </Pressable>
      </View>
    </View>
  );
}
