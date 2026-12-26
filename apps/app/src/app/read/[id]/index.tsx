import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import type { NativeScrollEvent, ScrollViewInstance } from "react-native";
import Animated, { useAnimatedStyle, withTiming } from "react-native-reanimated";

import { TYPE, useGoBack } from "@/design";
import { LanguageSheet } from "@/language-sheet";
import { ENGLISH, LANGUAGES } from "@/languages";
import type { Language } from "@/languages";
import { ListenBar } from "@/listen-bar";
import { messageOf } from "@/me";
import { useChapter, useFinishChapter, useReadingLanguage, useReadingProgress } from "@/reading";
import { READING_REWARD } from "@/rewards";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";

function ReaderHeader({ title, pages }: { title: string; pages: string }) {
  const { t } = useTranslation();
  const goBack = useGoBack();
  return (
    <View className="mx-6 flex-row items-center gap-2 border-b border-line pb-3 pt-7">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("common.back")}
        hitSlop={6}
        onPress={goBack}
        className="h-9 w-9 items-center justify-center rounded-full active:opacity-70"
      >
        <Icon name="arrow-left" color="ink-soft" />
      </Pressable>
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

/** Counts screens of text as pages, and remembers the place. */
const usePages = (id: string, finished: boolean) => {
  const { scrolled, save } = useReadingProgress();
  const scroller = useRef<ScrollViewInstance>(null);
  const restored = useRef(false);
  const [pages, setPages] = useState({ page: 1, count: 1 });

  const update = ({ contentOffset, contentSize, layoutMeasurement }: NativeScrollEvent) => {
    const count = Math.max(1, Math.ceil(contentSize.height / layoutMeasurement.height));
    const room = contentSize.height - layoutMeasurement.height;
    const read = room > 0 ? Math.min(1, Math.max(0, contentOffset.y / room)) : 0;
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
  const { pages, restoreAgain, scrollProps } = usePages(id, finish.isSuccess);
  const [picking, setPicking] = useState(false);
  const [speaking, setSpeaking] = useState<number>();
  const chooseLanguage = (next: Language) => {
    setPicking(false);
    if (next !== language) {
      setSpeaking(undefined);
      restoreAgain();
      setLanguage(next);
    }
  };
  const openQuiz = () => router.navigate({ pathname: "/read/[id]/quiz", params: { id } });
  const nextId = chapter?.nextChapterId;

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
        {finish.isSuccess ? null : (
          <View className="pt-4">
            <Button title={t("reader.takeQuiz")} kind="secondary" onPress={openQuiz} />
          </View>
        )}
      </ScrollView>
      <View className="gap-3 px-6 pb-7 pt-3">
        {chapter.audioParts > 0 ? (
          <ListenBar
            key={language}
            id={id}
            language={language}
            parts={chapter.audioParts}
            paragraphs={chapter.paragraphs}
            onSpeak={setSpeaking}
            onPickLanguage={() => setPicking(true)}
          />
        ) : null}
        {finish.isError ? <ErrorText>{messageOf(finish.error, t)}</ErrorText> : null}
        {finish.isSuccess ? (
          <>
            <Text accessibilityLiveRegion="polite" className={`text-center text-good ${TYPE.note}`}>
              {finish.data.earned > 0
                ? t("common.earned", { points: finish.data.earned, coin: t("coins.mind") })
                : t("reader.alreadyEarned", { coin: t("coins.mind") })}
            </Text>
            {nextId ? (
              <Button
                title={t("reader.nextChapter")}
                trailingIcon="arrow-right"
                onPress={() => router.replace({ pathname: "/read/[id]", params: { id: nextId } })}
              />
            ) : (
              <Text className={`text-center text-ink ${TYPE.title}`}>{t("reader.endOfBook")}</Text>
            )}
            <TextLink title={t("reader.takeQuiz")} onPress={openQuiz} />
          </>
        ) : (
          <Button
            title={t("reader.finish", { points: READING_REWARD, coin: t("coins.mind") })}
            busy={finish.isPending}
            onPress={() => finish.mutate(undefined, { onSuccess: () => forget(id) })}
          />
        )}
      </View>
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
