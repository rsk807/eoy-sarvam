import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import type { NativeScrollEvent, ScrollViewInstance } from "react-native";

import { TYPE, useGoBack } from "@/design";
import { LanguageSheet } from "@/language-sheet";
import { ENGLISH, LANGUAGES } from "@/languages";
import type { Language } from "@/languages";
import { ListenBar } from "@/listen-bar";
import { messageOf } from "@/me";
import { ROME } from "@/mock/rome";
import { useChapter, useFinishChapter, useReadingProgress } from "@/reading";
import { READING_REWARD } from "@/rewards";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";

function ReaderHeader({ title, pages }: { title: string; pages: string }) {
  const goBack = useGoBack();
  return (
    <View className="mx-6 flex-row items-center gap-2 border-b border-line pb-3 pt-7">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={6}
        onPress={goBack}
        className="h-9 w-9 items-center justify-center rounded-full active:opacity-70"
      >
        <Icon name="arrow-left" color="#5A6070" />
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
  const { progress, save } = useReadingProgress();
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
    const read = progress[id] ?? 0;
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
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { save: forget, finishRome, language: preferred, setLanguage } = useReadingProgress();
  const isRome = id === ROME.id;
  // The server does not know this chapter, so it cannot translate it.
  const language = isRome ? ENGLISH : preferred;
  const { data: chapter, isError, error, refetch, isFetching } = useChapter(id, language);
  const finish = useFinishChapter(id);
  const { pages, restoreAgain, scrollProps } = usePages(id, finish.isSuccess);
  const [picking, setPicking] = useState(false);
  const chooseLanguage = (next: Language) => {
    setPicking(false);
    if (next !== language) {
      restoreAgain();
      setLanguage(next);
    }
  };
  const openQuiz = () =>
    router.navigate({ pathname: isRome ? "/skill/[id]/quiz" : "/read/[id]/quiz", params: { id } });

  const finishChapter = () => {
    if (isRome) {
      finishRome();
      router.replace({
        pathname: "/reward",
        params: { title: "Chapter finished", currency: "mind", amount: READING_REWARD },
      });
    } else {
      finish.mutate(undefined, { onSuccess: () => forget(id, 0) });
    }
  };

  if (!chapter) {
    return (
      <SafeArea className="flex-1 bg-canvas">
        <ReaderHeader title="" pages="" />
        <View className="flex-1 justify-center gap-4 p-8">
          {isError ? (
            <>
              <ErrorText>{messageOf(error)}</ErrorText>
              <Button title="Try again" kind="secondary" busy={isFetching} onPress={() => void refetch()} />
              {language === ENGLISH ? null : (
                <TextLink title="Read in English" onPress={() => chooseLanguage(ENGLISH)} />
              )}
            </>
          ) : (
            <>
              <ActivityIndicator color="#111318" size="large" />
              {language === ENGLISH ? null : (
                <>
                  <Text accessibilityLiveRegion="polite" className={`text-center text-ink-soft ${TYPE.body}`}>
                    Getting the {LANGUAGES[language].english} version ready. The first time takes a little
                    longer.
                  </Text>
                  <TextLink title="Read in English" onPress={() => chooseLanguage(ENGLISH)} />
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
          <Text key={index} selectable className="font-reader text-[18px] leading-[30px] text-ink">
            {paragraph}
          </Text>
        ))}
        {finish.isSuccess ? null : (
          <View className="pt-4">
            <Button title="Take the Quiz" kind="secondary" onPress={openQuiz} />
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
            onPickLanguage={() => setPicking(true)}
          />
        ) : null}
        {finish.isError ? <ErrorText>{messageOf(finish.error)}</ErrorText> : null}
        {finish.isSuccess ? (
          <>
            <Text accessibilityLiveRegion="polite" className={`text-center text-good ${TYPE.note}`}>
              {finish.data.earned > 0
                ? `You earned ${finish.data.earned} Mind.`
                : "You already earned Mind for this chapter today."}
            </Text>
            <TextLink title="Take the Quiz" onPress={openQuiz} />
          </>
        ) : (
          <TextLink
            title={`Finish Chapter: Earn +${READING_REWARD} Mind`}
            busy={finish.isPending}
            onPress={finishChapter}
          />
        )}
      </View>
      {picking ? (
        <LanguageSheet language={language} onChoose={chooseLanguage} onClose={() => setPicking(false)} />
      ) : null}
    </SafeArea>
  );
}
