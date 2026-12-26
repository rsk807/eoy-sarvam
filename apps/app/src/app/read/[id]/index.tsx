import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import type { NativeScrollEvent, ScrollViewInstance } from "react-native";
import Animated, { useAnimatedStyle, withTiming } from "react-native-reanimated";

import { BackButton, TYPE, useGoBack } from "@/design";
import { LanguageSheet } from "@/language-sheet";
import { ENGLISH, LANGUAGES } from "@/languages";
import type { Language } from "@/languages";
import { ListenBar } from "@/listen-bar";
import { messageOf } from "@/me";
import { Rise } from "@/motion";
import {
  TooSoonError,
  useChapter,
  useFinishChapter,
  useReadingLanguage,
  useReadingProgress,
} from "@/reading";
import { READING_REWARD } from "@/rewards";
import { Tag } from "@/tag";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

function ReaderHeader({ title, pages }: { title: string; pages: string }) {
  const goBack = useGoBack();
  return (
    <View className="mx-6 flex-row items-center gap-2 border-b border-line pb-3 pt-7">
      <View className="w-9">
        <BackButton onPress={goBack} />
      </View>
      <Text numberOfLines={1} className={`flex-1 text-center text-ink-soft ${TYPE.note}`}>
        {title}
      </Text>
      <Text
        className={`min-w-9 text-right text-ink-soft ${TYPE.note}`}
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {pages}
      </Text>
    </View>
  );
}

/** Dims while another paragraph is being read aloud. */
function Paragraph({ text, dimmed }: { text: string; dimmed: boolean }) {
  const style = useAnimatedStyle(() => ({ opacity: withTiming(dimmed ? 0.45 : 1, { duration: 400 }) }));
  return (
    <Animated.View style={style}>
      <Text selectable className="font-reader text-[18px] leading-[30px] text-ink">
        {text}
      </Text>
    </Animated.View>
  );
}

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
  const { scrolled, save } = useReadingProgress();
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
        save(id, read);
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
    restored.current = true;
    const count = Math.max(1, Math.ceil(content / screen));
    const read = scrolled[id] ?? 0;
    setPages({ page: 1 + Math.round(read * (count - 1)), count });
    scroller.current?.scrollTo({ y: read * (content - screen), animated: false });
  };

  return {
    pages,
    /** Finds the place again in a translation, where the text is longer or shorter. */
    restoreAgain: () => {
      restored.current = false;
      heights.current = { screen: 0, content: 0 };
    },
    scrollProps: {
      ref: scroller,
      scrollEventThrottle: 100,
      onLayout: (event: { nativeEvent: { layout: { height: number } } }) =>
        restore({ screen: event.nativeEvent.layout.height }),
      onScroll: (event: { nativeEvent: NativeScrollEvent }) => update(event.nativeEvent),
      onContentSizeChange: (_: number, content: number) => restore({ content }),
    },
  };
};

export default function ReaderScreen() {
  useKeepAwake();
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { forget, setLanguage } = useReadingProgress();
  const language = useReadingLanguage();
  const { data: chapter, isError, error, refetch, isFetching } = useChapter(id, language);
  const finish = useFinishChapter(id);
  const complete = () => finish.mutate(undefined, { onSuccess: () => forget(id) });
  const ended = useRef(false);
  const reachEnd = () => {
    if (!ended.current) {
      ended.current = true;
      complete();
    }
  };
  const { pages, restoreAgain, scrollProps } = usePages(id, finish.isSuccess, reachEnd);
  const [startWith, setStartWith] = useState<number>();
  const [picking, setPicking] = useState(false);
  const [speaking, setSpeaking] = useState<number>();
  const chooseLanguage = (next: Language) => {
    setPicking(false);
    if (next !== language) {
      setStartWith(speaking);
      setSpeaking(undefined);
      restoreAgain();
      setLanguage(next);
    }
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
  const reward = `+${READING_REWARD} ${t("coins.mind")}`;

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
      <ReaderHeader title={`${chapter.title}: ${chapter.chapter}`} pages={`${pages.page} / ${pages.count}`} />
      <ScrollView
        {...scrollProps}
        contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 24, gap: 16 }}
      >
        <Text accessibilityRole="header" className="font-reader-strong text-[24px] leading-[36px] text-ink">
          {chapter.chapter}
        </Text>
        {chapter.paragraphs.map((paragraph, index) => (
          <Paragraph key={index} text={paragraph} dimmed={speaking !== undefined && speaking !== index} />
        ))}
        <View className="gap-3 pt-8">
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
            startWith={startWith}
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
