import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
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
import { BackButton, TYPE, useGoBack } from "@/design";
import { genreText } from "@/genres";
import { numberText } from "@/i18n/format";
import { KeepReading } from "@/keep-reading";
import { messageOf } from "@/me";
import { useBooks, useShelf } from "@/reading";
import type { BookCard, Genre } from "@/reading";
import { READING_REWARD } from "@/rewards";
import { SearchBox } from "@/search-box";
import { SectionTitle } from "@/section-title";
import { Tag } from "@/tag";
import { Button, ErrorText, SafeArea } from "@/ui";

const MARGIN = 20;
const COLUMNS = 3;
const GAP = 12;
/** Popular books are the first row, so their covers are larger. */
const POPULAR_WIDTH = 132;
const COVER_WIDTH = 104;
/** Two lines of title and one of author, under a cover. */
const CAPTION_HEIGHT = 62;
/** Long enough that a word is typed before it is searched. */
const SEARCH_DELAY_MS = 350;

type Row =
  | { kind: "shelf"; key: string; genre: Genre | undefined }
  | { kind: "books"; key: string; books: ReadonlyArray<BookCard> };

/** Popular already shows the same classics, so they only have a filter. */
const WITHOUT_ROW: Genre = "Classics";

const rowsOf = (books: ReadonlyArray<BookCard>): Array<Row> =>
  Array.from({ length: Math.ceil(books.length / COLUMNS) }, (_, index) => {
    const row = books.slice(index * COLUMNS, (index + 1) * COLUMNS);
    return { kind: "books", key: String(row[0]?.id), books: row };
  });

const useDelayed = (value: string) => {
  const [delayed, setDelayed] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDelayed(value), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return delayed;
};

function BookTile({ book, width }: { book: BookCard; width: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("library.bookBy", { title: book.title, author: book.author })}
      onPress={() => router.navigate({ pathname: "/read/book/[bookId]", params: { bookId: book.id } })}
      className="active:opacity-80"
      style={{ width }}
    >
      <View className="w-full overflow-hidden rounded-xl bg-sand" style={{ aspectRatio: 2 / 3 }}>
        <BookCover {...book} small />
      </View>
      <Text numberOfLines={2} className="mt-2 font-strong text-[13px] leading-[18px] text-ink">
        {book.title}
      </Text>
      <Text numberOfLines={1} className="mt-0.5 font-body text-[12px] leading-4 text-ink-soft">
        {book.author}
      </Text>
    </Pressable>
  );
}

/** One sideways row of books. It loads once it is scrolled to. */
function Shelf({ genre, onOpen }: { genre: Genre | undefined; onOpen: (genre: Genre) => void }) {
  const { t } = useTranslation();
  const books = useBooks(genre, "");
  const width = genre ? COVER_WIDTH : POPULAR_WIDTH;
  const height = (width * 3) / 2 + CAPTION_HEIGHT;
  const found = books.data?.pages[0]?.books ?? [];
  if (books.isSuccess && found.length === 0) {
    return null;
  }
  return (
    <View className="gap-3 pb-7">
      <SectionTitle title={genre ? genreText(genre, t) : t("library.popular")}>
        {genre ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t("library.seeAll")}, ${genreText(genre, t)}`}
            hitSlop={14}
            onPress={() => onOpen(genre)}
            className="active:opacity-60"
          >
            <Text className={`text-ink-soft ${TYPE.note}`}>{t("library.seeAll")}</Text>
          </Pressable>
        ) : null}
      </SectionTitle>
      {books.isError ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => void books.refetch()}
          className="min-h-12 justify-center active:opacity-60"
        >
          <Text className={`text-ink-soft ${TYPE.note}`}>{t("common.tryAgain")}</Text>
        </Pressable>
      ) : (
        <FlatList
          horizontal
          data={found}
          keyExtractor={({ id }) => String(id)}
          renderItem={({ item }) => <BookTile book={item} width={width} />}
          showsHorizontalScrollIndicator={false}
          initialNumToRender={4}
          windowSize={3}
          keyboardShouldPersistTaps="handled"
          style={{ marginHorizontal: -MARGIN, minHeight: height, flexGrow: 0 }}
          contentContainerStyle={{ gap: GAP, paddingHorizontal: MARGIN }}
          ListEmptyComponent={
            <View className="flex-row" style={{ gap: GAP }}>
              {[0, 1, 2, 3].map((index) => (
                <View key={index} className="rounded-xl bg-sand" style={{ width, height: (width * 3) / 2 }} />
              ))}
            </View>
          }
        />
      )}
    </View>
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
  const { t } = useTranslation();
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
            className={`min-h-[34px] justify-center rounded-full px-4 ${selected ? "bg-ink" : "bg-sand"}`}
          >
            <Text
              className={`text-[12px] leading-4 ${selected ? "font-strong text-on-ink" : "font-note text-ink-soft"}`}
            >
              {genre ? genreText(genre, t) : t("library.allPicks")}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export default function LibraryScreen() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const list = useRef<FlatList<Row>>(null);
  const [filtersTop, setFiltersTop] = useState(0);
  const cover = (useWindowDimensions().width - MARGIN * 2 - GAP * (COLUMNS - 1)) / COLUMNS;
  const [typed, setTyped] = useState("");
  const [genre, setGenre] = useState<Genre>();
  const search = useDelayed(typed.trim());
  const shelf = useShelf();
  const books = useBooks(genre, search);
  const genres = shelf.data?.genres ?? [];
  const total = books.data?.pages[0]?.total ?? 0;
  const browsing = !genre && !search;
  const failed = books.isError ? books : shelf.isError ? shelf : undefined;

  /** Only while the server is still collecting its first books. */
  const empty = browsing && books.isSuccess && total === 0;
  const rows: Array<Row> = browsing
    ? [undefined, ...genres.filter((each) => each !== WITHOUT_ROW)].map((each) => ({
        kind: "shelf",
        key: each ?? "popular",
        genre: each,
      }))
    : rowsOf(books.data?.pages.flatMap((page) => page.books) ?? []);

  /** From far down the page, the genre would otherwise open below what is on screen. */
  const openGenre = (next: Genre) => {
    setGenre(next);
    list.current?.scrollToOffset({ offset: filtersTop, animated: false });
  };

  return (
    <SafeArea edges={["top"]} className="flex-1 bg-canvas">
      <View className="gap-4 px-5 pb-3 pt-4">
        <View className="flex-row items-center gap-3">
          <BackButton onPress={goBack} />
          <Text accessibilityRole="header" className={`flex-1 text-ink ${TYPE.headline}`}>
            {t("library.title")}
          </Text>
          <Tag
            label={t("library.rewardPerChapter", { points: READING_REWARD, coin: t("coins.mind") })}
            tone="mind"
          />
        </View>
        <SearchBox
          label={t("library.search")}
          placeholder={t("library.searchHint")}
          value={typed}
          onChange={setTyped}
        />
      </View>
      <FlatList
        ref={list}
        data={failed || empty ? [] : rows}
        keyExtractor={({ key }) => key}
        renderItem={({ item }) =>
          item.kind === "shelf" ? (
            <Shelf genre={item.genre} onOpen={openGenre} />
          ) : (
            <View
              className={`flex-row pb-5 ${books.isPlaceholderData ? "opacity-40" : ""}`}
              style={{ gap: GAP }}
            >
              {item.books.map((book) => (
                <BookTile key={book.id} book={book} width={cover} />
              ))}
            </View>
          )
        }
        initialNumToRender={3}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: MARGIN, paddingTop: 8, paddingBottom: 48 }}
        onEndReachedThreshold={1}
        onEndReached={() => {
          if (!browsing && books.hasNextPage && !books.isFetchingNextPage) {
            void books.fetchNextPage();
          }
        }}
        ListHeaderComponent={
          <>
            {search ? null : <KeepReading books={shelf.data?.reading ?? []} margin={MARGIN} />}
            <View
              className={`pb-4 ${!search && shelf.data?.reading.length ? "pt-5" : ""}`}
              onLayout={({ nativeEvent }) => setFiltersTop(nativeEvent.layout.y)}
            >
              <Filters genres={genres} value={genre} onChange={setGenre} />
            </View>
            {browsing || failed ? null : (
              <View className="pb-3">
                <SectionTitle title={search ? t("library.results") : genre ? genreText(genre, t) : ""}>
                  {books.isSuccess && !books.isPlaceholderData ? (
                    <Text className={`text-ink-soft ${TYPE.note}`}>
                      {t("library.titles", { count: total, amount: numberText(total) })}
                    </Text>
                  ) : null}
                </SectionTitle>
              </View>
            )}
          </>
        }
        ListEmptyComponent={
          failed ? (
            <View className="gap-4 py-8">
              <ErrorText>{messageOf(failed.error, t)}</ErrorText>
              <Button
                title={t("common.tryAgain")}
                kind="secondary"
                busy={books.isFetching || shelf.isFetching}
                onPress={() => void Promise.all([books.refetch(), shelf.refetch()])}
              />
            </View>
          ) : books.isPending ? (
            <ActivityIndicator colorClassName="accent-ink" size="large" className="py-16" />
          ) : (
            <Text className={`py-10 text-center text-ink-soft ${TYPE.body}`}>
              {t(browsing ? "library.filling" : "library.noMatch")}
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
