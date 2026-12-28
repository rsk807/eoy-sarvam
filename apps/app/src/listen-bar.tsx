import { useMutation } from "@tanstack/react-query";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useEffectEvent, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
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
import { buildAudioPartMap, seekTargetFromMap, shouldPreloadNext, spokenLineFromMap } from "@/reader-follow";
import type { ReaderLine } from "@/reader-follow";
import { audioSource, prepareAudio } from "@/reading";
import { ErrorText, Icon } from "@/ui";

const SPEEDS = [1, 1.25, 1.5] as const;
/** Poll audio position every 150ms (vs 500ms default) so line scrolling never lags behind speech. */
const STATUS_INTERVAL_MS = 150;
/** Compensate for audio pipeline + scroll animation latency so lines lift right as Bulbul speaks them. */
const AUDIO_SYNC_LEAD_SECONDS = 0.5;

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

export type ListenBarHandle = {
  seekToLine: (line: number) => void;
};

/** Plays the chapter part by part. Nothing is made or downloaded until it is asked for. */
export function ListenBar({
  id,
  title,
  chapter,
  language,
  parts,
  paragraphs,
  lines,
  startWith,
  controlRef,
  onAudioActive,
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
  lines: ReadonlyArray<ReaderLine>;
  /** Plays from this reading line right away, to go on in another language. */
  startWith: number | undefined;
  /** Imperative handle for double-tap-to-seek from the reader screen. */
  controlRef?: RefObject<ListenBarHandle | null>;
  /** True once audio has been started/requested for this chapter. */
  onAudioActive?: (active: boolean) => void;
  /** Gets the line being read aloud, and undefined while it is quiet. */
  onSpeak: (line: number | undefined) => void;
  /** The whole chapter was read aloud. */
  onEnd: () => void;
  onPickLanguage: () => void;
}) {
  const { t } = useTranslation();
  const partMap = useMemo(() => buildAudioPartMap(lines, paragraphs), [lines, paragraphs]);
  const [part, setPart] = useState(() =>
    startWith === undefined ? undefined : (partMap.lineToPart.get(startWith) ?? 0),
  );
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  /** Keeps the double-tapped or resumed line highlighted while an unloaded part prepares. */
  const [seekingLine, setSeekingLine] = useState<number | undefined>(() => startWith);
  const player = useAudioPlayer(null, { updateInterval: STATUS_INTERVAL_MS });
  const status = useAudioPlayerStatus(player);
  const prefetched = useRef(new Map<number, Promise<void>>());
  const requestToken = useRef(0);
  /** Part index whose audio source has genuinely finished loading into the player. */
  const loadedPart = useRef<number | undefined>(undefined);
  const pendingSeek = useRef<{ part: number; ratio: number } | undefined>(undefined);

  const ensurePrepared = (targetPart: number) => {
    const existing = prefetched.current.get(targetPart);
    if (existing) {
      return existing;
    }
    const task = prepareAudio(id, language, targetPart).catch((error: unknown) => {
      // Drop failed prefetches so the boundary retry can try again or surface the error.
      prefetched.current.delete(targetPart);
      throw error;
    });
    prefetched.current.set(targetPart, task);
    return task;
  };

  // The player keeps quiet about failures, so each part is asked for first and played once it is ready.
  const prepare = useMutation({ mutationFn: (next: number) => ensurePrepared(next) });
  const loading = prepare.isPending || (prepare.isSuccess && !status.isLoaded);

  const load = (next: number, autoPlay = true) => {
    const token = ++requestToken.current;
    loadedPart.current = undefined;
    // Silence and clear the previous part immediately so old narration never bleeds while loading.
    player.pause();
    player.replace(null);
    prepare.mutate(next, {
      onSuccess: () => {
        if (token !== requestToken.current) {
          return;
        }
        player.replace(audioSource(id, language, next));
        player.setPlaybackRate(speed);
        // When seeking mid-part, wait for isLoaded + seekTo before starting playback.
        if (autoPlay && pendingSeek.current?.part !== next) {
          player.play();
        }
      },
      onError: () => {
        if (token === requestToken.current) {
          pendingSeek.current = undefined;
          setSeekingLine(undefined);
        }
      },
    });
  };
  const playPart = (next: number, autoPlay = true) => {
    setPart(next);
    load(next, autoPlay);
  };

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true });
  }, []);

  const reportActive = useEffectEvent((active: boolean) => onAudioActive?.(active));
  useEffect(() => {
    reportActive(part !== undefined);
  }, [part]);

  const goOn = useEffectEvent(() => {
    if (part !== undefined) {
      if (startWith !== undefined) {
        const target = seekTargetFromMap(partMap, startWith);
        pendingSeek.current = target;
        load(target.part, false);
      } else {
        load(part, true);
      }
    }
  });
  useEffect(() => goOn(), []);

  // Track when the active part is truly loaded, and run any pending cross-part seek before playing.
  const finishPendingSeek = useEffectEvent(async (targetPart: number, ratio: number, duration: number) => {
    const token = requestToken.current;
    try {
      await player.seekTo(ratio * duration);
    } finally {
      if (token === requestToken.current && loadedPart.current === targetPart) {
        player.setPlaybackRate(speed);
        player.play();
        setSeekingLine(undefined);
      }
    }
  });
  useEffect(() => {
    if (part === undefined || prepare.isPending || !status.isLoaded || status.duration <= 0) {
      return;
    }
    loadedPart.current = part;
    const pending = pendingSeek.current;
    if (pending && pending.part === part) {
      pendingSeek.current = undefined;
      void finishPendingSeek(part, pending.ratio, status.duration);
    }
  }, [part, prepare.isPending, status.isLoaded, status.duration]);

  // Strictly preload ONLY the immediate next part (~10 real seconds before current part ends).
  const preloadNext = useEffectEvent((targetPart: number) => {
    void ensurePrepared(targetPart).catch(() => {});
  });
  useEffect(() => {
    if (
      part !== undefined &&
      loadedPart.current === part &&
      status.isLoaded &&
      status.playing &&
      status.currentTime > 0 &&
      shouldPreloadNext(part, parts, status.currentTime, status.duration, speed)
    ) {
      preloadNext(part + 1);
    }
  }, [part, parts, status.isLoaded, status.playing, status.currentTime, status.duration, speed]);

  // Handle double-tap-to-seek only when audio mode is already active.
  useImperativeHandle(controlRef, () => ({
    seekToLine: (line: number) => {
      if (part === undefined) {
        return;
      }
      const target = seekTargetFromMap(partMap, line);
      if (target.part === part && loadedPart.current === part && status.isLoaded && status.duration > 0) {
        pendingSeek.current = undefined;
        setSeekingLine(undefined);
        void player.seekTo(target.ratio * status.duration);
        player.setPlaybackRate(speed);
        player.play();
      } else {
        pendingSeek.current = target;
        setSeekingLine(line);
        playPart(target.part, false);
      }
    },
  }));

  const playNext = useEffectEvent(() => {
    if (part === undefined || pendingSeek.current) {
      return;
    }
    if (part + 1 < parts) {
      playPart(part + 1, true);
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
      playPart(part ?? 0, true);
    } else if (status.playing) {
      player.pause();
    } else if (status.didJustFinish) {
      playPart(0, true);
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
  const syncHeard =
    status.duration > 0
      ? Math.min(1, (status.currentTime + AUDIO_SYNC_LEAD_SECONDS * speed) / status.duration)
      : 0;
  const speaking =
    seekingLine !== undefined
      ? seekingLine
      : part !== undefined && status.playing && status.isLoaded
        ? spokenLineFromMap(partMap, part, syncHeard, lines.length - 1)
        : undefined;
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
