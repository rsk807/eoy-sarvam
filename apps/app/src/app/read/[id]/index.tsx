import { selectionAsync } from "expo-haptics";
import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams, useRouter } from "expo-router";
import { memo, useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import type { NativeScrollEvent, ScrollViewInstance } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, withTiming } from "react-native-reanimated";

import { BackButton, TYPE, useGoBack } from "@/design";
import { LanguageSheet } from "@/language-sheet";
import { ENGLISH, LANGUAGES } from "@/languages";
import type { Language } from "@/languages";
import { ListenBar } from "@/listen-bar";
import type { ListenBarHandle } from "@/listen-bar";
import { messageOf, useReward } from "@/me";
import { Rise } from "@/motion";
import { buildReaderLines, centeredLine, jumpDirectionFor, scrollYForLine } from "@/reader-follow";
import type { LineRect, ReaderLine } from "@/reader-follow";
import {
  TooSoonError,
  useBookPreview,
  useChapter,
  useFinishChapter,
  useReadingLanguage,
  useReadingProgress,
} from "@/reading";
import { READING_REWARD } from "@/rewards";
import { Tag } from "@/tag";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

function ReaderHeader({
  title,
  pages,
  bookmarked,
  onToggleBookmark,
}: {
  title: string;
  pages: string;
  bookmarked?: boolean;
  onToggleBookmark?: () => void;
}) {
  const { t } = useTranslation();
  const goBack = useGoBack();
  return (
    <View className="mx-6 flex-row items-center gap-2 border-b border-line pb-3 pt-7">
      <View className="w-9">
        <BackButton onPress={goBack} />
      </View>
      <Text numberOfLines={1} className={`flex-1 text-center text-ink-soft ${TYPE.note}`}>
        {title}
      </Text>
      <View className="flex-row items-center gap-1">
        {pages ? (
          <Text
            className={`min-w-9 text-right text-ink-soft ${TYPE.note}`}
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {pages}
          </Text>
        ) : null}
        {onToggleBookmark ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(bookmarked ? "reader.bookmarked" : "reader.bookmark")}
            accessibilityState={{ selected: bookmarked }}
            onPress={onToggleBookmark}
            className="-mr-2 h-12 w-12 items-center justify-center rounded-full active:opacity-60"
          >
            <Icon
              name={bookmarked ? "bookmark-check" : "bookmark"}
              size={20}
              color={bookmarked ? "mind" : "ink-soft"}
            />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const DOUBLE_TAP_MS = 320;
const FOCUS_DURATION_MS = 180;

type LineTone = "plain" | "active" | "near" | "far";

/** Spotify-lyrics-style line: memoized by 4-state tone so only 2-4 rows ever re-render per line advance. */
const ReaderLineRow = memo(function ReaderLineRow({
  line,
  tone,
  canSeek,
  onMeasure,
  onDoubleTap,
}: {
  line: ReaderLine;
  tone: LineTone;
  canSeek: boolean;
  onMeasure: (index: number, y: number, height: number) => void;
  onDoubleTap: (index: number) => void;
}) {
  const lastTap = useRef(0);
  const active = tone === "active";
  const targetOpacity = tone === "plain" || active ? 1 : tone === "near" ? 0.54 : 0.34;
  const style = useAnimatedStyle(() => ({
    opacity: withTiming(targetOpacity, {
      duration: FOCUS_DURATION_MS,
      reduceMotion: ReduceMotion.System,
    }),
    transform: [
      {
        translateY: withTiming(active ? -2 : 0, {
          duration: FOCUS_DURATION_MS,
          reduceMotion: ReduceMotion.System,
        }),
      },
      {
        scale: withTiming(active ? 1.035 : 1, {
          duration: FOCUS_DURATION_MS,
          reduceMotion: ReduceMotion.System,
        }),
      },
    ],
  }));
  const body = (
    <Text
      selectable={!canSeek}
      className={`${active ? "font-reader-strong" : "font-reader"} text-[18px] leading-[30px] text-ink`}
    >
      {line.text}
    </Text>
  );
  return (
    <Animated.View
      style={[{ transformOrigin: "left" }, style]}
      onLayout={({ nativeEvent: { layout } }) => onMeasure(line.index, layout.y, layout.height)}
      className={line.isParagraphStart && line.index > 0 ? "mt-4" : "mt-1"}
    >
      {canSeek ? (
        <Pressable
          onPress={() => {
            const now = Date.now();
            if (now - lastTap.current <= DOUBLE_TAP_MS) {
              lastTap.current = 0;
              onDoubleTap(line.index);
            } else {
              lastTap.current = now;
            }
          }}
        >
          {body}
        </Pressable>
      ) : (
        body
      )}
    </Animated.View>
  );
});

function TextLink({ title, busy = false, onPress }: { title: string; busy?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy }}
      disabled={busy}
      hitSlop={14}
      onPress={onPress}
      className={`self-center border-b border-ink active:opacity-70 ${busy ? "opacity-50" : ""}`}
    >
      <Text className={`text-ink ${TYPE.labelLarge}`}>{title}</Text>
    </Pressable>
  );
}

/** What to do after the last line. */
function EndTile({
  icon,
  title,
  note,
  primary = false,
  onPress,
}: {
  icon: IconName;
  title: string;
  note: string;
  primary?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${note}`}
      onPress={onPress}
      className={`flex-1 gap-5 rounded-[20px] p-4 active:opacity-80 ${primary ? "bg-ink" : "bg-sand"}`}
    >
      <Icon name={icon} size={20} color={primary ? "on-ink" : "mind"} />
      <View>
        <Text className={`font-strong text-[15px] leading-5 ${primary ? "text-on-ink" : "text-ink"}`}>
          {title}
        </Text>
        <Text className={`font-body text-[12px] leading-4 ${primary ? "text-on-ink/70" : "text-ink-soft"}`}>
          {note}
        </Text>
      </View>
    </Pressable>
  );
}

/** How close to the bottom counts as the end of the chapter. */
const END_SPACE = 80;
const SETTLED_MS = 1000;

/** Counts screens of text as pages, and remembers the place. */
const usePages = (id: string, finished: boolean, onEnd: () => void) => {
  const scroller = useRef<ScrollViewInstance>(null);
  const restored = useRef(false);
  const [pages, setPages] = useState({ page: 1, count: 1 });
  /** Nothing to scroll, so the end is on screen from the start. */
  const [fits, setFits] = useState(false);
  const end = useEffectEvent(onEnd);
  useEffect(() => {
    if (!fits) {
      return undefined;
    }
    // The text can still grow after the first layout.
    const timer = setTimeout(() => end(), SETTLED_MS);
    return () => clearTimeout(timer);
  }, [fits]);

  const update = ({ contentOffset, contentSize, layoutMeasurement }: NativeScrollEvent) => {
    const count = Math.max(1, Math.ceil(contentSize.height / layoutMeasurement.height));
    const room = contentSize.height - layoutMeasurement.height;
    const read = room > 0 ? Math.min(1, Math.max(0, contentOffset.y / room)) : 0;
    if (room - contentOffset.y < END_SPACE) {
      onEnd();
    }
    const page = 1 + Math.round(read * (count - 1));
    if (page !== pages.page || count !== pages.count) {
      setPages({ page, count });
      if (!finished) {
        useReadingProgress.getState().save(id, read);
      }
    }
  };

  // The two heights arrive separately, in either order, and the text can still grow after the first one.
  const heights = useRef({ screen: 0, content: 0 });
  const restore = (known: Partial<{ screen: number; content: number }>) => {
    heights.current = { ...heights.current, ...known };
    const { screen, content } = heights.current;
    setFits(screen > 0 && content > 0 && content <= screen);
    if (restored.current || screen === 0 || content <= screen) {
      return;
    }
    const { bookmarks, scrolled } = useReadingProgress.getState();
    // When a line bookmark exists, ReaderScreen restores directly to that line once measured.
    if (bookmarks[id] !== undefined) {
      return;
    }
    restored.current = true;
    const count = Math.max(1, Math.ceil(content / screen));
    const read = scrolled[id] ?? 0;
    setPages({ page: 1 + Math.round(read * (count - 1)), count });
    scroller.current?.scrollTo({ y: read * (content - screen), animated: false });
  };

  return {
    pages,
    fits,
    scroller,
    heights,
    syncPages: (y: number, screen: number, content: number) => {
      const count = Math.max(1, Math.ceil(content / screen));
      const room = content - screen;
      const read = room > 0 ? Math.min(1, Math.max(0, y / room)) : 0;
      setPages({ page: 1 + Math.round(read * (count - 1)), count });
    },
    markRestored: () => {
      restored.current = true;
    },
    isRestored: () => restored.current,
    /** Finds the place again in a translation, where the text is longer or shorter. */
    restoreAgain: () => {
      restored.current = false;
      heights.current = { screen: 0, content: 0 };
    },
    onLayout: (height: number) => restore({ screen: height }),
    onScroll: update,
    onContentSizeChange: (content: number) => restore({ content }),
  };
};

export default function ReaderScreen() {
  useKeepAwake();
  const { t } = useTranslation();
  const payNow = useReward();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookId = Number(id.split("-")[0]);
  const preview = useBookPreview(String(bookId));
  // Subscribe only to the boolean bookmark state so saving scroll/line progress never re-renders the reader.
  const isBookmarked = useReadingProgress((state) => state.savedBooks.some((item) => item.bookId === bookId));
  const language = useReadingLanguage();
  const { data: chapter, isError, error, refetch, isFetching } = useChapter(id, language);
  const finish = useFinishChapter(id);
  const complete = () =>
    finish.mutate(undefined, { onSuccess: () => useReadingProgress.getState().forget(id) });
  const ended = useRef(false);
  const reachEnd = () => {
    if (!ended.current) {
      ended.current = true;
      complete();
    }
  };

  const {
    pages,
    fits,
    scroller,
    heights,
    syncPages,
    markRestored,
    isRestored,
    restoreAgain,
    onLayout: pageLayout,
    onScroll: pageScroll,
    onContentSizeChange: pageContentSize,
  } = usePages(id, finish.isSuccess, reachEnd);

  const lines = chapter ? buildReaderLines(chapter.paragraphs) : [];
  const lineCount = lines.length;

  const rects = useRef<Record<number, LineRect>>({});
  const following = useRef(true);
  const userDragged = useRef(false);
  const restoreTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scrollMetrics = useRef({ y: 0, viewport: 0, content: 0 });
  const listenBarRef = useRef<ListenBarHandle | null>(null);
  const [centered, setCentered] = useState<number>();
  const [jumpDirection, setJumpDirection] = useState<"down" | "up">();
  const [startWith, setStartWith] = useState<number>();
  const [picking, setPicking] = useState(false);
  const [speaking, setSpeaking] = useState<number>();
  const [audioActive, setAudioActive] = useState(false);

  useEffect(() => () => clearTimeout(restoreTimer.current), []);

  const refreshJump = (currentSpeaking: number | undefined, y: number, viewport: number) => {
    const next =
      currentSpeaking !== undefined
        ? jumpDirectionFor(rects.current[currentSpeaking], y, viewport, following.current)
        : undefined;
    setJumpDirection((prev) => (prev === next ? prev : next));
  };

  const scrollToLine = (index: number, animated: boolean) => {
    const rect = rects.current[index];
    const { screen, content } = heights.current;
    if (!rect || screen <= 0 || content <= screen) {
      return undefined;
    }
    const y = scrollYForLine(rect, screen, content);
    scroller.current?.scrollTo({ y, animated });
    scrollMetrics.current.y = y;
    refreshJump(speaking, y, screen);
    return y;
  };

  const [initialBookmark, setInitialBookmark] = useState<number | undefined>(
    () => useReadingProgress.getState().bookmarks[id],
  );
  const clampedBookmark =
    initialBookmark !== undefined && lineCount > 0 ? Math.min(initialBookmark, lineCount - 1) : undefined;

  const tryRestoreBookmark = () => {
    if (clampedBookmark === undefined || isRestored() || userDragged.current) {
      return;
    }
    const rect = rects.current[clampedBookmark];
    const { screen, content } = heights.current;
    // Wait until ScrollView has laid out past this line so Android does not clamp scrollTo to 0.
    if (!rect || screen <= 0 || content <= screen || content < rect.y + rect.height) {
      return;
    }
    const targetY = scrollYForLine(rect, screen, content);
    markRestored();
    scrollMetrics.current = { y: targetY, viewport: screen, content };
    syncPages(targetY, screen, content);
    setCentered(targetY >= 80 ? clampedBookmark : undefined);
    const apply = () => {
      if (userDragged.current) {
        return;
      }
      const latestRect = rects.current[clampedBookmark] ?? rect;
      const latest = heights.current;
      const y = scrollYForLine(latestRect, latest.screen || screen, latest.content || content);
      scroller.current?.scrollTo({ y, animated: false });
      scrollMetrics.current.y = y;
    };
    requestAnimationFrame(apply);
    clearTimeout(restoreTimer.current);
    restoreTimer.current = setTimeout(apply, 80);
  };

  const updateSilentFocus = (y: number, viewport: number) => {
    if (speaking !== undefined || lineCount === 0) {
      return;
    }
    const nextCentered = centeredLine(rects.current, lineCount, y, viewport);
    setCentered(nextCentered);
    // Never overwrite a saved bookmark before initial restore finishes.
    if ((isRestored() || userDragged.current) && !finish.isSuccess) {
      if (nextCentered !== undefined) {
        useReadingProgress.getState().saveBookmark(id, nextCentered);
      } else if (userDragged.current && y < 20) {
        useReadingProgress.getState().saveBookmark(id, 0);
      }
    }
  };

  const onMetrics = (y: number, viewport: number, content: number) => {
    scrollMetrics.current = { y, viewport, content };
    if (viewport > 0 && content > viewport) {
      tryRestoreBookmark();
    }
    refreshJump(speaking, y, viewport);
    updateSilentFocus(y, viewport);
  };

  const scrollProps = {
    ref: scroller,
    scrollEventThrottle: 64,
    onScrollBeginDrag: () => {
      userDragged.current = true;
      markRestored();
      clearTimeout(restoreTimer.current);
      following.current = false;
      const { y, viewport } = scrollMetrics.current;
      refreshJump(speaking, y, viewport);
    },
    onScrollEndDrag: (event: { nativeEvent: NativeScrollEvent }) => {
      const e = event.nativeEvent;
      updateSilentFocus(e.contentOffset.y, e.layoutMeasurement.height);
    },
    onMomentumScrollEnd: (event: { nativeEvent: NativeScrollEvent }) => {
      const e = event.nativeEvent;
      updateSilentFocus(e.contentOffset.y, e.layoutMeasurement.height);
    },
    onLayout: (event: { nativeEvent: { layout: { height: number } } }) => {
      const screen = event.nativeEvent.layout.height;
      pageLayout(screen);
      onMetrics(scrollMetrics.current.y, screen, heights.current.content);
    },
    onScroll: (event: { nativeEvent: NativeScrollEvent }) => {
      const e = event.nativeEvent;
      pageScroll(e);
      onMetrics(e.contentOffset.y, e.layoutMeasurement.height, e.contentSize.height);
    },
    onContentSizeChange: (_: number, content: number) => {
      pageContentSize(content);
      onMetrics(scrollMetrics.current.y, heights.current.screen, content);
    },
  };

  // Auto-follow line by line and bookmark the spoken line while Bulbul plays.
  const prevSpeaking = useRef<number | undefined>(undefined);
  const followSpoken = useEffectEvent((current: number | undefined) => {
    const { y, viewport } = scrollMetrics.current;
    if (current !== undefined) {
      if (prevSpeaking.current === undefined) {
        following.current = true;
      }
      if (!finish.isSuccess) {
        useReadingProgress.getState().saveBookmark(id, current);
      }
      if (following.current) {
        scrollToLine(current, true);
      } else {
        refreshJump(current, y, viewport);
      }
    } else {
      refreshJump(undefined, y, viewport);
    }
    prevSpeaking.current = current;
  });
  useEffect(() => {
    followSpoken(speaking);
  }, [speaking]);

  const chooseLanguage = (next: Language) => {
    setPicking(false);
    if (next !== language) {
      setStartWith(speaking);
      setSpeaking(undefined);
      setCentered(undefined);
      setJumpDirection(undefined);
      setAudioActive(false);
      userDragged.current = false;
      clearTimeout(restoreTimer.current);
      rects.current = {};
      restoreAgain();
      setInitialBookmark(useReadingProgress.getState().bookmarks[id]);
      useReadingProgress.getState().setLanguage(next);
    }
  };

  const jumpToAudio = () => {
    if (speaking === undefined) {
      return;
    }
    following.current = true;
    scrollToLine(speaking, true);
  };

  const seekToLine = useCallback(
    (index: number) => {
      following.current = true;
      setJumpDirection(undefined);
      const rect = rects.current[index];
      const { screen, content } = heights.current;
      if (rect && screen > 0 && content > screen) {
        const y = scrollYForLine(rect, screen, content);
        scroller.current?.scrollTo({ y, animated: true });
        scrollMetrics.current.y = y;
      }
      listenBarRef.current?.seekToLine(index);
    },
    [heights, scroller],
  );

  const restoreTarget = useRef<number | undefined>(undefined);
  useEffect(() => {
    restoreTarget.current = clampedBookmark;
  }, [clampedBookmark]);
  const [bookmarkMeasured, setBookmarkMeasured] = useState(0);
  const handleMeasureLine = useCallback((index: number, y: number, height: number) => {
    rects.current[index] = { y, height };
    if (restoreTarget.current === index) {
      setBookmarkMeasured((count) => count + 1);
    }
  }, []);
  const triggerRestore = useEffectEvent(() => tryRestoreBookmark());
  useEffect(() => {
    if (bookmarkMeasured > 0) {
      triggerRestore();
    }
  }, [bookmarkMeasured]);

  const activeIndex = speaking ?? (fits ? undefined : centered);

  // Immediately record this opened chapter so Dashboard & Recent stay in sync without waiting on /shelf.
  const trackRecent = useEffectEvent((opened: NonNullable<typeof chapter>) => {
    if (!Number.isFinite(bookId) || bookId <= 0) {
      return;
    }
    const words = opened.paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
    useReadingProgress.getState().recordRecent({
      id: bookId,
      title: opened.title,
      author: opened.author,
      genre: preview?.genre ?? "Book",
      chapterId: opened.id,
      chapter: opened.chapter,
      chapters: preview?.chapters ?? null,
      chapterMinutes: Math.max(1, Math.round(words / 230)),
      done: 0,
      minutes: preview?.minutes ?? null,
    });
  });
  useEffect(() => {
    if (chapter) {
      trackRecent(chapter);
    }
  }, [chapter]);

  const toggleBookmark = () => {
    if (!chapter || !Number.isFinite(bookId) || bookId <= 0) {
      return;
    }
    void selectionAsync();
    useReadingProgress.getState().toggleSavedBook({
      bookId,
      title: chapter.title,
      author: chapter.author,
      genre: preview?.genre ?? "Book",
      chapterId: chapter.id,
      chapter: chapter.chapter,
      line: activeIndex ?? useReadingProgress.getState().bookmarks[id] ?? 0,
    });
  };

  // Someone who read ahead only has to stay a little longer.
  const secondsLeft = finish.error instanceof TooSoonError ? finish.error.secondsLeft : undefined;
  const tryAgain = useEffectEvent(complete);
  useEffect(() => {
    if (secondsLeft === undefined) {
      return undefined;
    }
    const timer = setTimeout(() => tryAgain(), secondsLeft * 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, finish.failureCount, finish.submittedAt]);

  const openQuiz = () => router.navigate({ pathname: "/read/[id]/quiz", params: { id } });
  const nextId = chapter?.nextChapterId;
  const reward = `+${payNow(READING_REWARD)} ${t("coins.mind")}`;

  if (!chapter) {
    return (
      <SafeArea className="flex-1 bg-canvas">
        <ReaderHeader title="" pages="" />
        <View className="flex-1 justify-center gap-4 p-8">
          {isError ? (
            <>
              <ErrorText>{messageOf(error, t)}</ErrorText>
              <Button
                title={t("common.tryAgain")}
                kind="secondary"
                busy={isFetching}
                onPress={() => void refetch()}
              />
              {language === ENGLISH ? null : (
                <TextLink title={t("reader.readInEnglish")} onPress={() => chooseLanguage(ENGLISH)} />
              )}
            </>
          ) : (
            <>
              <ActivityIndicator colorClassName="accent-ink" size="large" />
              {language === ENGLISH ? null : (
                <>
                  <Text accessibilityLiveRegion="polite" className={`text-center text-ink-soft ${TYPE.body}`}>
                    {t("reader.translating", { language: LANGUAGES[language].name })}
                  </Text>
                  <TextLink title={t("reader.readInEnglish")} onPress={() => chooseLanguage(ENGLISH)} />
                </>
              )}
            </>
          )}
        </View>
      </SafeArea>
    );
  }

  return (
    <SafeArea className="flex-1 bg-canvas">
      <ReaderHeader
        title={`${chapter.title}: ${chapter.chapter}`}
        pages={`${pages.page} / ${pages.count}`}
        bookmarked={isBookmarked}
        onToggleBookmark={toggleBookmark}
      />
      <View className="relative flex-1">
        <ScrollView
          {...scrollProps}
          contentContainerStyle={{ paddingLeft: 24, paddingRight: 30, paddingVertical: 24 }}
        >
          <Text
            accessibilityRole="header"
            className="mb-4 font-reader-strong text-[24px] leading-[36px] text-ink"
          >
            {chapter.chapter}
          </Text>
          {lines.map((line) => {
            const tone: LineTone =
              activeIndex === undefined
                ? "plain"
                : activeIndex === line.index
                  ? "active"
                  : Math.abs(activeIndex - line.index) === 1
                    ? "near"
                    : "far";
            return (
              <ReaderLineRow
                key={line.index}
                line={line}
                tone={tone}
                canSeek={audioActive}
                onMeasure={handleMeasureLine}
                onDoubleTap={seekToLine}
              />
            );
          })}
          <View className="gap-3 pt-10">
            {finish.isPending ? <ActivityIndicator colorClassName="accent-ink" className="py-2" /> : null}
            {secondsLeft === undefined ? null : (
              <Text accessibilityLiveRegion="polite" className={`text-ink-soft ${TYPE.note}`}>
                {messageOf(finish.error, t)}
              </Text>
            )}
            {finish.isError && secondsLeft === undefined ? (
              <>
                <ErrorText>{messageOf(finish.error, t)}</ErrorText>
                <Button title={t("common.tryAgain")} kind="secondary" onPress={complete} />
              </>
            ) : null}
            {finish.isSuccess ? (
              <Rise className="flex-row items-center justify-between gap-3 pb-1">
                <Text accessibilityLiveRegion="polite" className={`shrink text-ink ${TYPE.title}`}>
                  {t(nextId ? "reader.chapterDone" : "reader.endOfBook")}
                </Text>
                {finish.data.earned > 0 ? (
                  <Tag label={`+${finish.data.earned} ${t("coins.mind")}`} tone="mind" />
                ) : null}
              </Rise>
            ) : null}
            {finish.data?.earned === 0 ? (
              <Text className={`text-ink-soft ${TYPE.note}`}>
                {t("reader.alreadyEarned", { coin: t("coins.mind") })}
              </Text>
            ) : null}
            <View className="flex-row gap-3">
              <EndTile icon="sparkles" title={t("reader.takeQuiz")} note={reward} onPress={openQuiz} />
              {finish.isSuccess && nextId ? (
                <EndTile
                  primary
                  icon="arrow-right"
                  title={t("reader.nextChapter")}
                  note={reward}
                  onPress={() => router.replace({ pathname: "/read/[id]", params: { id: nextId } })}
                />
              ) : null}
            </View>
          </View>
        </ScrollView>
        {jumpDirection && !fits ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("reader.jumpToAudio")}
            onPress={jumpToAudio}
            className="absolute bottom-3 right-5 h-12 w-12 items-center justify-center rounded-full bg-ink active:opacity-80"
            style={{ boxShadow: "0 6px 16px rgba(17, 19, 24, 0.2)" }}
          >
            <Icon name={jumpDirection === "down" ? "arrow-down" : "arrow-up"} color="on-ink" size={20} />
          </Pressable>
        ) : null}
      </View>
      {chapter.audioParts > 0 ? (
        <View className="px-4 pb-4 pt-2">
          <ListenBar
            key={language}
            id={id}
            title={chapter.title}
            chapter={chapter.chapter}
            language={language}
            parts={chapter.audioParts}
            paragraphs={chapter.paragraphs}
            lines={lines}
            startWith={startWith}
            controlRef={listenBarRef}
            onAudioActive={setAudioActive}
            onSpeak={setSpeaking}
            onEnd={reachEnd}
            onPickLanguage={() => setPicking(true)}
          />
        </View>
      ) : null}
      {picking ? (
        <LanguageSheet
          title={t("reader.readIn")}
          note={t("reader.readInNote")}
          englishNote={t("reader.original")}
          language={language}
          onChoose={chooseLanguage}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </SafeArea>
  );
}
