import { selectionAsync } from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { useAnimatedStyle } from "react-native-reanimated";

import { BookCover } from "@/book-cover";
import { BackButton, TYPE, useGoBack } from "@/design";
import { genreText } from "@/genres";
import { messageOf, useReward } from "@/me";
import { MotionView, useGrow } from "@/motion";
import { useBook, useBookPreview, useReadingProgress } from "@/reading";
import { READING_REWARD } from "@/rewards";
import { Tag } from "@/tag";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";

type Book = NonNullable<ReturnType<typeof useBook>["data"]>;
type Chapter = Book["contents"][number];

const SUMMARY_LINES = 4;

/** Swings open from its spine. */
function Cover({ children }: { children: ReactNode }) {
  const opened = useGrow(1, { duration: 900 });
  const style = useAnimatedStyle(() => ({
    opacity: opened.get(),
    transform: [{ perspective: 900 }, { rotateY: `${(1 - opened.get()) * -55}deg` }],
  }));
  return (
    <MotionView
      className="my-2 h-60 w-40"
      style={[
        { transformOrigin: "left", boxShadow: "0 8px 20px rgba(0, 0, 0, 0.18)", borderRadius: 12 },
        style,
      ]}
    >
      <View className="flex-1 overflow-hidden rounded-xl">{children}</View>
    </MotionView>
  );
}

function About({ book }: { book: Book }) {
  const { t } = useTranslation();
  const reward = useReward();
  const { title, author, genre, minutes, summary, contents } = book;
  const [expanded, setExpanded] = useState(false);
  const done = contents.filter((chapter) => chapter.done).length;
  return (
    <View className="items-center gap-4 pb-6">
      <Cover>
        <BookCover {...book} />
      </Cover>
      <View className="gap-1">
        <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
          {title}
        </Text>
        <Text className={`text-center text-ink-soft ${TYPE.body}`}>{author}</Text>
      </View>
      <View className="flex-row flex-wrap justify-center gap-1">
        <Tag
          label={t("library.perChapter", { genre: genreText(genre, t), minutes: minutes ?? 1 })}
          tone="plain"
        />
        <Tag label={`+${reward(READING_REWARD)} ${t("coins.mind")}`} tone="mind" />
      </View>
      {summary ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded(!expanded)}
          className="max-w-[330px] gap-1"
        >
          <Text
            numberOfLines={expanded ? undefined : SUMMARY_LINES}
            className={`text-center text-ink-soft ${TYPE.body}`}
          >
            {summary}
          </Text>
          <Text className={`text-center text-ink ${TYPE.label}`}>
            {t(expanded ? "library.showLess" : "library.readMore")}
          </Text>
        </Pressable>
      ) : null}
      <View className="mt-2 w-full flex-row items-center justify-between">
        <Text accessibilityRole="header" className="font-title text-[18px] leading-6 text-ink">
          {t("library.chapters")}
        </Text>
        <Text className="font-code-soft text-[12px] leading-4 text-ink-soft">
          {t("library.chaptersRead", { done, total: contents.length })}
        </Text>
      </View>
    </View>
  );
}

function ChapterRow({
  chapter,
  isNext,
  onPress,
}: {
  chapter: Chapter;
  isNext: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const label = t("library.chapterLabel", { title: chapter.title, count: chapter.minutes });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={chapter.done ? `${label}, ${t("library.chapterRead")}` : label}
      onPress={onPress}
      className="min-h-[52px] flex-row items-center gap-3 border-t border-line py-3 active:opacity-60"
    >
      <Icon
        name={chapter.done ? "circle-check" : "book-open"}
        size={18}
        color={chapter.done ? "good" : isNext ? "mind" : "ink-soft"}
      />
      <Text numberOfLines={2} className={`flex-1 text-ink ${isNext ? TYPE.title : TYPE.body}`}>
        {chapter.title}
      </Text>
      <Text className="font-code-soft text-[12px] leading-4 text-ink-soft">
        {chapter.minutes} {t("units.min")}
      </Text>
    </Pressable>
  );
}

export default function BookIntroScreen() {
  const { t } = useTranslation();
  const reward = useReward();
  const router = useRouter();
  const goBack = useGoBack();
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const numericId = Number(bookId);
  const { data: book, isError, error, refetch, isFetching } = useBook(bookId);
  const preview = useBookPreview(bookId);
  const { savedBooks, toggleSavedBook } = useReadingProgress();
  const shown = book ?? preview;
  const isBookmarked = savedBooks.some((item) => item.bookId === numericId);
  const open = (id: string) => router.navigate({ pathname: "/read/[id]", params: { id } });

  const toggleBookmark = () => {
    if (!shown) {
      return;
    }
    void selectionAsync();
    toggleSavedBook({
      bookId: shown.id,
      title: shown.title,
      author: shown.author,
      genre: shown.genre,
      ...(book?.started ? { chapterId: book.nextChapterId } : null),
    });
  };

  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between px-5 pb-2 pt-4">
        <BackButton onPress={goBack} />
        {shown ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(isBookmarked ? "library.bookmarkRemove" : "library.bookmarkAdd", {
              title: shown.title,
            })}
            accessibilityState={{ selected: isBookmarked }}
            onPress={toggleBookmark}
            className="h-12 w-12 items-center justify-center rounded-full active:opacity-60"
          >
            <Icon
              name={isBookmarked ? "bookmark-check" : "bookmark"}
              size={22}
              color={isBookmarked ? "mind" : "ink-soft"}
            />
          </Pressable>
        ) : null}
      </View>
      {book ? (
        <>
          <FlatList
            data={book.contents}
            keyExtractor={({ id }) => id}
            ListHeaderComponent={<About book={book} />}
            renderItem={({ item }) => (
              <ChapterRow
                chapter={item}
                isNext={book.started && item.id === book.nextChapterId}
                onPress={() => open(item.id)}
              />
            )}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          />
          <View className="px-5 pb-6 pt-3">
            <Button
              title={t(book.started ? "library.continue" : "library.start")}
              trailingIcon="arrow-right"
              onPress={() => open(book.nextChapterId)}
            />
          </View>
        </>
      ) : (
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
            </>
          ) : preview ? (
            <View className="flex-1 items-center gap-4 pt-4">
              <Cover>
                <BookCover {...preview} />
              </Cover>
              <View className="gap-1">
                <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
                  {preview.title}
                </Text>
                <Text className={`text-center text-ink-soft ${TYPE.body}`}>{preview.author}</Text>
              </View>
              <View className="flex-row flex-wrap justify-center gap-1">
                <Tag label={genreText(preview.genre, t)} tone="plain" />
                <Tag label={`+${reward(READING_REWARD)} ${t("coins.mind")}`} tone="mind" />
              </View>
              <View className="mt-8 items-center gap-3">
                <ActivityIndicator colorClassName="accent-ink" size="large" />
                <Text className={`text-center text-ink-soft ${TYPE.body}`}>{t("library.opening")}</Text>
              </View>
            </View>
          ) : (
            <>
              <ActivityIndicator colorClassName="accent-ink" size="large" />
              <Text className={`text-center text-ink-soft ${TYPE.body}`}>{t("library.opening")}</Text>
            </>
          )}
        </View>
      )}
    </SafeArea>
  );
}
