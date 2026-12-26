import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

import { BookCover } from "@/book-cover";
import { RoundButton, TYPE, useGoBack } from "@/design";
import { messageOf, useMe } from "@/me";
import { Fill } from "@/motion";
import { useBooks, useReadingProgress, useShelf } from "@/reading";
import type { BookCard, BookInProgress, Genre } from "@/reading";
import { READING_REWARD } from "@/rewards";
import { SearchBox } from "@/search-box";
import { Tag } from "@/tag";
import { Button, ErrorText, SafeArea } from "@/ui";

const MARGIN = 20;
const COLUMNS = 3;
const GAP = 12;
/** Long enough that a word is typed before it is searched. */
const SEARCH_DELAY_MS = 350;

const useDelayed = (value: string) => {
  const [delayed, setDelayed] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDelayed(value), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return delayed;
};

function SectionTitle({ title, right, blue = false }: { title: string; right?: string; blue?: boolean }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text accessibilityRole="header" className="font-title text-[18px] leading-6 text-ink">
        {title}
      </Text>
      {right ? (
        <Text
          className={`text-[12px] leading-4 ${blue ? "font-code-soft text-mind" : "font-note text-ink-soft"}`}
        >
          {right}
        </Text>
      ) : null}
    </View>
  );
}

function ContinueCard({ book, width }: { book: BookInProgress; width: number }) {
  const router = useRouter();
  const scrolled = useReadingProgress((state) => state.scrolled[book.chapterId] ?? 0);
  const progress = (book.done + scrolled) / (book.chapters ?? 1);
  const resume = () => router.navigate({ pathname: "/read/[id]", params: { id: book.chapterId } });
  return (
    <Pressable
      accessible={false}
      onPress={() => router.navigate({ pathname: "/read/book/[bookId]", params: { bookId: book.id } })}
      className="flex-row items-center gap-4 rounded-[20px] border border-line bg-card p-4"
      style={{ width }}
    >
      <View className="h-[132px] w-[88px] overflow-hidden rounded-xl bg-sand">
        <BookCover {...book} small />
      </View>
      <View className="flex-1">
        <Text numberOfLines={2} className="font-headline text-[18px] leading-6 text-ink">
          {book.title}
        </Text>
        <Text numberOfLines={1} className="mt-0.5 font-body text-[12px] leading-4 text-ink-soft">
          {book.author} · {book.chapter}
        </Text>
        <View className="mt-3 h-1.5 overflow-hidden rounded-full bg-sand">
          <Fill value={progress} color="bg-mind" />
        </View>
        <View className="mt-3 flex-row items-center justify-between">
          <Text className="font-code-soft text-[12px] leading-4 text-ink-soft">
            ~{Math.max(1, Math.ceil(book.chapterMinutes * (1 - scrolled)))} min left
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Resume ${book.title}`}
            hitSlop={12}
            onPress={resume}
            className="rounded-full bg-ink px-4 py-2 active:opacity-80"
          >
            <Text className="font-strong text-[12px] leading-4 text-on-ink">Resume</Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

function ContinueReading({ books }: { books: Array<BookInProgress> }) {
  const { width } = useWindowDimensions();
  const [first] = books;
  if (!first) {
    return null;
  }
  const full = width - MARGIN * 2;
  const percent = Math.round((first.done / (first.chapters ?? 1)) * 100);
  return (
    <View className="mb-6 gap-2.5">
      <SectionTitle title="Keep reading" right={`${percent}% complete`} blue />
      {books.length === 1 ? (
        <ContinueCard book={first} width={full} />
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -MARGIN, flexGrow: 0 }}
          contentContainerStyle={{ gap: 12, paddingHorizontal: MARGIN, paddingBottom: 4 }}
        >
          {books.map((book) => (
            <ContinueCard key={book.id} book={book} width={full - 28} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function GridCard({ book, width }: { book: BookCard; width: number }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${book.title} by ${book.author}`}
      onPress={() => router.navigate({ pathname: "/read/book/[bookId]", params: { bookId: book.id } })}
      className="mb-5 active:opacity-80"
      style={{ width }}
    >
      <View className="mb-2 w-full overflow-hidden rounded-xl bg-sand" style={{ aspectRatio: 2 / 3 }}>
        <BookCover {...book} small />
      </View>
      <Text numberOfLines={2} className="font-strong text-[14px] leading-[18px] text-ink">
        {book.title}
      </Text>
      <Text numberOfLines={1} className="font-body text-[12px] leading-4 text-ink-soft">
        {book.author}
      </Text>
      <Text className="font-strong text-[12px] leading-4 text-mind">
        {book.minutes === null ? "New" : `${book.minutes} min`}
      </Text>
    </Pressable>
  );
}

function Filters({
  genres,
  value,
  onChange,
}: {
  genres: ReadonlyArray<Genre>;
  value: Genre | undefined;
  onChange: (genre: Genre | undefined) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ marginHorizontal: -MARGIN, flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: MARGIN, paddingVertical: 7 }}
    >
      {[undefined, ...genres].map((genre) => {
        const selected = genre === value;
        return (
          <Pressable
            key={genre ?? "all"}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            hitSlop={{ top: 7, bottom: 7 }}
            onPress={() => onChange(genre)}
            className={`h-[34px] justify-center rounded-full border px-4 ${selected ? "border-ink bg-ink" : "border-line bg-card"}`}
          >
            <Text
              className={`text-[12px] leading-4 ${selected ? "font-strong text-on-ink" : "font-note text-ink-soft"}`}
            >
              {genre ?? "All picks"}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export default function ShelfScreen() {
  const goBack = useGoBack();
  const cover = (useWindowDimensions().width - MARGIN * 2 - GAP * (COLUMNS - 1)) / COLUMNS;
  const [typed, setTyped] = useState("");
  const [genre, setGenre] = useState<Genre>();
  const search = useDelayed(typed.trim());
  const shelf = useShelf();
  const books = useBooks(genre, search);
  const working = useMe().data?.agent.working === true;
  const found = books.data?.pages.flatMap((page) => page.books) ?? [];
  const total = books.data?.pages[0]?.total ?? 0;
  const picks = !genre && !search;

  return (
    <SafeArea edges={["top"]} className="flex-1 bg-canvas">
      <FlatList
        data={found}
        numColumns={COLUMNS}
        keyExtractor={({ id }) => String(id)}
        renderItem={({ item }) => <GridCard book={item} width={cover} />}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        columnWrapperStyle={{ gap: GAP }}
        contentContainerStyle={{ paddingHorizontal: MARGIN, paddingTop: 24, paddingBottom: 48 }}
        onEndReachedThreshold={1}
        onEndReached={() => {
          if (books.hasNextPage && !books.isFetchingNextPage) {
            void books.fetchNextPage();
          }
        }}
        ListHeaderComponent={
          <>
            <View className="mb-5 flex-row items-center justify-between">
              <RoundButton icon="arrow-left" label="Back" onPress={goBack} />
              <Tag label={`+${READING_REWARD} Mind a chapter`} tone="mind" />
            </View>
            <View className="mb-4 gap-1">
              <Text accessibilityRole="header" className="font-headline text-[28px] leading-[34px] text-ink">
                Library
              </Text>
              <Text className="font-body text-[14px] leading-5 text-ink-soft">
                {working ? "Good reads while your agent builds." : "Good reads for a quiet break."}
              </Text>
            </View>
            <SearchBox label="Search books" placeholder="Title or author" value={typed} onChange={setTyped} />
            <View className="mb-4 mt-2">
              <Filters genres={shelf.data?.genres ?? []} value={genre} onChange={setGenre} />
            </View>
            {picks ? <ContinueReading books={shelf.data?.reading ?? []} /> : null}
            <View className="mb-3">
              <SectionTitle
                title={search ? "Results" : (genre ?? "Popular")}
                right={
                  books.isSuccess
                    ? `${total.toLocaleString("en-IN")} ${total === 1 ? "title" : "titles"}`
                    : ""
                }
              />
            </View>
          </>
        }
        ListEmptyComponent={
          books.isError ? (
            <View className="gap-4 py-8">
              <ErrorText>{messageOf(books.error)}</ErrorText>
              <Button
                title="Try again"
                kind="secondary"
                busy={books.isFetching}
                onPress={() => void Promise.all([books.refetch(), shelf.refetch()])}
              />
            </View>
          ) : books.isPending ? (
            <ActivityIndicator colorClassName="accent-ink" size="large" className="py-16" />
          ) : (
            <Text className={`py-10 text-center text-ink-soft ${TYPE.body}`}>
              {picks ? "The library is filling up. Try again in a minute." : "No books match that."}
            </Text>
          )
        }
        ListFooterComponent={
          books.isFetchingNextPage ? (
            <ActivityIndicator colorClassName="accent-ink" className="py-6" />
          ) : undefined
        }
      />
    </SafeArea>
  );
}
