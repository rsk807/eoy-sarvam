import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View, useWindowDimensions } from "react-native";

import { BookCover } from "@/book-cover";
import { TYPE, useGoBack } from "@/design";
import { messageOf } from "@/me";
import { bookOf } from "@/mock/books";
import { todaysPick, useChapters } from "@/reading";
import type { Chapter } from "@/reading";
import { READING_REWARD } from "@/rewards";
import { Tag } from "@/tag";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";

const GENRE_LABELS = { Classics: "Classic", Philosophy: "Philosophy", Memes: "Meme" };

function BookPage({ chapter, width }: { chapter: Chapter; width: number }) {
  const { genre, teaser } = bookOf(chapter.id);
  return (
    <View className="items-center justify-center gap-4 px-5" style={{ width }}>
      <View className="h-[272px] w-60 items-center justify-center">
        <View className="absolute h-56 w-56 rounded-full bg-sand" />
        <View className="h-[252px] w-[168px] rounded-2xl shadow-lg">
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={`${chapter.title} by ${chapter.author}`}
            className="flex-1 overflow-hidden rounded-2xl"
          >
            <BookCover {...chapter} />
          </View>
        </View>
      </View>
      <View className="flex-row flex-wrap justify-center gap-1">
        <Tag label={`${GENRE_LABELS[genre]} · ~${chapter.minutes} min`} tone="plain" />
        {chapter.readToday ? (
          <Tag label="Read today" tone="good" />
        ) : (
          <Tag label={`+${READING_REWARD} Mind`} tone="mind" />
        )}
      </View>
      <Text className={`max-w-[300px] text-center text-ink-soft ${TYPE.body}`}>{teaser}</Text>
    </View>
  );
}

/** Swipe to look at the other books. */
function Books({ chapters, startId }: { chapters: Array<Chapter>; startId: string }) {
  const router = useRouter();
  const goBack = useGoBack();
  const { width } = useWindowDimensions();
  const first = Math.max(
    0,
    chapters.findIndex(({ id }) => id === startId),
  );
  const [index, setIndex] = useState(first);
  const chapter = chapters[index];
  return (
    <>
      <View className="flex-row items-center justify-between px-5 pt-8">
        <CloseButton onPress={goBack} />
        {chapter && chapter === todaysPick(chapters) ? <Tag label="Today's Pick" tone="plain" /> : null}
      </View>
      <View className="flex-1 justify-center gap-4">
        <FlatList
          horizontal
          pagingEnabled
          data={chapters}
          keyExtractor={({ id }) => id}
          initialScrollIndex={first}
          getItemLayout={(_, position) => ({ length: width, offset: width * position, index: position })}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={({ nativeEvent }) => setIndex(Math.round(nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => <BookPage chapter={item} width={width} />}
          style={{ flexGrow: 0 }}
        />
        <View
          accessible
          accessibilityLabel={`Book ${index + 1} of ${chapters.length}`}
          className="flex-row justify-center gap-2"
        >
          {chapters.map(({ id }, position) => (
            <View
              key={id}
              className={`h-2 rounded-full ${position === index ? "w-6 bg-ink" : "w-2 bg-line-deep"}`}
            />
          ))}
        </View>
      </View>
      <View className="px-5 pb-8 pt-3">
        <Button
          title="Get Started"
          trailingIcon="arrow-right"
          disabled={!chapter}
          onPress={() => {
            if (chapter) {
              router.replace({ pathname: "/read/[id]", params: { id: chapter.id } });
            }
          }}
        />
      </View>
    </>
  );
}

function CloseButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Close"
      hitSlop={2}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full border border-line bg-card active:opacity-70"
    >
      <Icon name="x" />
    </Pressable>
  );
}

export default function BookIntroScreen() {
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: chapters, isError, error, refetch, isFetching } = useChapters();
  return (
    <SafeArea className="flex-1 bg-canvas">
      {chapters ? (
        <Books chapters={chapters} startId={id} />
      ) : (
        <>
          <View className="flex-row px-5 pt-8">
            <CloseButton onPress={goBack} />
          </View>
          <View className="flex-1 justify-center gap-4 p-8">
            {isError ? (
              <>
                <ErrorText>{messageOf(error)}</ErrorText>
                <Button title="Try again" kind="secondary" busy={isFetching} onPress={() => void refetch()} />
              </>
            ) : (
              <ActivityIndicator color="#111318" size="large" />
            )}
          </View>
        </>
      )}
    </SafeArea>
  );
}
