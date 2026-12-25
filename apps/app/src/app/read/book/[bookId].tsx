import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";

import { BookCover } from "@/book-cover";
import { RoundButton, TYPE, useGoBack } from "@/design";
import { messageOf } from "@/me";
import { useBook } from "@/reading";
import { READING_REWARD } from "@/rewards";
import { Tag } from "@/tag";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";

type Book = NonNullable<ReturnType<typeof useBook>["data"]>;
type Chapter = Book["contents"][number];

const SUMMARY_LINES = 4;

function About({ book }: { book: Book }) {
  const { title, author, genre, minutes, summary, contents } = book;
  const [expanded, setExpanded] = useState(false);
  const done = contents.filter((chapter) => chapter.done).length;
  return (
    <View className="items-center gap-4 pb-6">
      <View className="h-[272px] w-60 items-center justify-center">
        <View className="absolute h-56 w-56 rounded-full bg-sand" />
        <View className="h-[252px] w-[168px] rounded-2xl shadow-lg">
          <View className="flex-1 overflow-hidden rounded-2xl">
            <BookCover {...book} />
          </View>
        </View>
      </View>
      <View className="gap-1">
        <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headline}`}>
          {title}
        </Text>
        <Text className={`text-center text-ink-soft ${TYPE.body}`}>{author}</Text>
      </View>
      <View className="flex-row flex-wrap justify-center gap-1">
        <Tag label={`${genre} · ~${minutes ?? 1} min a chapter`} tone="plain" />
        <Tag label={`+${READING_REWARD} Mind`} tone="mind" />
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
          <Text className={`text-center text-ink ${TYPE.label}`}>{expanded ? "Show less" : "Read more"}</Text>
        </Pressable>
      ) : null}
      <View className="mt-2 w-full flex-row items-center justify-between">
        <Text
          accessibilityRole="header"
          className="font-strong text-[12px] uppercase leading-4 tracking-[0.6px] text-ink-soft"
        >
          Chapters
        </Text>
        <Text className="font-code-soft text-[12px] leading-4 text-mind">
          {done} of {contents.length} read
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${chapter.title}, ${chapter.minutes} minutes${chapter.done ? ", read" : ""}`}
      onPress={onPress}
      className={`min-h-[52px] flex-row items-center gap-3 border-t border-line px-1 py-3 active:opacity-60 ${isNext ? "bg-mind-soft" : ""}`}
    >
      <Icon
        name={chapter.done ? "circle-check" : "book-open"}
        size={18}
        color={chapter.done ? "#15803D" : isNext ? "#2F54EB" : "#5A6070"}
      />
      <Text numberOfLines={2} className={`flex-1 text-ink ${isNext ? TYPE.title : TYPE.body}`}>
        {chapter.title}
      </Text>
      <Text className="font-code-soft text-[12px] leading-4 text-ink-soft">{chapter.minutes} min</Text>
    </Pressable>
  );
}

export default function BookIntroScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const { data: book, isError, error, refetch, isFetching } = useBook(bookId);
  const open = (id: string) => router.navigate({ pathname: "/read/[id]", params: { id } });

  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between px-5 pb-2 pt-6">
        <RoundButton icon="x" label="Close" onPress={goBack} />
        <Text className={`text-ink-soft ${TYPE.note}`}>From Project Gutenberg</Text>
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
              title={book.started ? "Continue Reading" : "Get Started"}
              trailingIcon="arrow-right"
              onPress={() => open(book.nextChapterId)}
            />
          </View>
        </>
      ) : (
        <View className="flex-1 justify-center gap-4 p-8">
          {isError ? (
            <>
              <ErrorText>{messageOf(error)}</ErrorText>
              <Button title="Try again" kind="secondary" busy={isFetching} onPress={() => void refetch()} />
            </>
          ) : (
            <>
              <ActivityIndicator color="#111318" size="large" />
              <Text className={`text-center text-ink-soft ${TYPE.body}`}>
                Opening the book. The first time takes a few seconds.
              </Text>
            </>
          )}
        </View>
      )}
    </SafeArea>
  );
}
