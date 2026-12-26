import { audioParts } from "@playcosi/api/text";
import { useMutation } from "@tanstack/react-query";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import {
  ReduceMotion,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { BookCover } from "@/book-cover";
import { TYPE } from "@/design";
import { LANGUAGES } from "@/languages";
import type { Language } from "@/languages";
import { messageOf } from "@/me";
import { MotionView } from "@/motion";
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

/** The part that a paragraph starts in. */
const partWith = (paragraphs: Array<string>, paragraph: number) => {
  const start = paragraphs.slice(0, paragraph).reduce((sum, text) => sum + text.length + 1, 0);
  let end = 0;
  return Math.max(
    0,
    audioParts(paragraphs).findIndex((text) => {
      end += text.length + 1;
      return start < end;
    }),
  );
};

const BAR_DELAYS = [0, 260, 130];

/** Three moving bars that show the voice is on. */
function PlayingBar({ delay }: { delay: number }) {
  const height = useSharedValue(0.35);
  useEffect(() => {
    height.set(
      withDelay(
        delay,
        withRepeat(withTiming(1, { duration: 420, reduceMotion: ReduceMotion.System }), -1, true),
      ),
    );
    return () => cancelAnimation(height);
  }, [delay, height]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: height.get() }] }));
  return <MotionView className="h-3 w-[3px] rounded-full bg-mind" style={style} />;
}

function PlayingBars() {
  return (
    <View className="flex-row items-center gap-[2px]">
      {BAR_DELAYS.map((delay) => (
        <PlayingBar key={delay} delay={delay} />
      ))}
    </View>
  );
}

/** Plays the chapter part by part. Nothing is made or downloaded until it is asked for. */
export function ListenBar({
  id,
  title,
  chapter,
  language,
  parts,
  paragraphs,
  startWith,
  onSpeak,
  onEnd,
  onPickLanguage,
}: {
  id: string;
  title: string;
  chapter: string;
  language: Language;
  parts: number;
  paragraphs: Array<string>;
  /** Plays from this paragraph right away, to go on in another language. */
  startWith: number | undefined;
  /** Gets the paragraph being read aloud, and undefined while it is quiet. */
  onSpeak: (paragraph: number | undefined) => void;
  /** The whole chapter was read aloud. */
  onEnd: () => void;
  onPickLanguage: () => void;
}) {
  const { t } = useTranslation();
  const [part, setPart] = useState(() =>
    startWith === undefined ? undefined : partWith(paragraphs, startWith),
  );
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  // The player keeps quiet about failures, so each part is asked for first and played once it is ready.
  const prepare = useMutation({ mutationFn: (next: number) => prepareAudio(id, language, next) });
  const loading = prepare.isPending || (prepare.isSuccess && !status.isLoaded);

  const load = (next: number) =>
    prepare.mutate(next, {
      onSuccess: () => {
        player.replace(audioSource(id, language, next));
        player.setPlaybackRate(speed);
        player.play();
      },
    });
  const playPart = (next: number) => {
    setPart(next);
    load(next);
  };

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true });
  }, []);

  const goOn = useEffectEvent(() => {
    if (part !== undefined) {
      load(part);
    }
  });
  useEffect(() => goOn(), []);

  const playNext = useEffectEvent(() => {
    if (part === undefined) {
      return;
    }
    if (part + 1 < parts) {
      playPart(part + 1);
    } else {
      onEnd();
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
      <View
        className="overflow-hidden rounded-[24px] bg-bar"
        style={{ boxShadow: "0 8px 24px rgba(17, 19, 24, 0.12)" }}
      >
        <View className="flex-row items-center gap-3 p-3">
          <View className="h-[60px] w-10 overflow-hidden rounded-lg bg-sand">
            <BookCover id={Number(id.split("-")[0])} title={title} author="" genre="" small />
          </View>
          <View className="flex-1 gap-1.5">
            <View className="flex-row items-center gap-2">
              {status.playing ? <PlayingBars /> : null}
              <Text numberOfLines={1} className="shrink font-strong text-[14px] leading-5 text-ink">
                {loading ? t("reader.gettingAudio") : part === undefined ? t("reader.listen") : chapter}
              </Text>
            </View>
            <View className="flex-row gap-1.5">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("reader.languageLabel", { language: LANGUAGES[language].name })}
                hitSlop={{ top: 10, bottom: 10, left: 8 }}
                onPress={onPickLanguage}
                className="h-8 flex-row items-center gap-1 rounded-full bg-bar-on pl-3 pr-2 active:opacity-70"
              >
                <Text className={`text-ink ${TYPE.note}`}>{LANGUAGES[language].name}</Text>
                <Icon name="chevron-down" size={14} color="ink-soft" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("reader.speed", { speed })}
                hitSlop={{ top: 10, bottom: 10, right: 8 }}
                onPress={nextSpeed}
                className="h-8 min-w-12 items-center justify-center rounded-full bg-bar-on px-2.5 active:opacity-70"
              >
                <Text className={`text-ink ${TYPE.note}`} style={{ fontVariant: ["tabular-nums"] }}>
                  {`${speed}x`}
                </Text>
              </Pressable>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(status.playing ? "reader.pause" : "reader.listen")}
            accessibilityState={{ busy: loading }}
            onPress={toggle}
            className="h-12 w-12 items-center justify-center rounded-full bg-ink active:opacity-80"
          >
            {loading ? (
              <ActivityIndicator size="small" colorClassName="accent-on-ink" />
            ) : (
              <Icon name={status.playing ? "pause" : "play"} color="on-ink" size={20} />
            )}
          </Pressable>
        </View>
        {part === undefined ? null : (
          <View className="mx-3 mb-3 h-1 overflow-hidden rounded-full bg-bar-on">
            <View className="h-full rounded-full bg-ink" style={{ width: `${progress * 100}%` }} />
          </View>
        )}
      </View>
    </View>
  );
}
