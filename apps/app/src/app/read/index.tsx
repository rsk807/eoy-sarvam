import { Image } from "expo-image";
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
import { Fill } from "@/motion";
import {
  coverSource,
  mergeRecentEntries,
  useBooks,
  usePrefetchBook,
  useReadingProgress,
  useShelf,
} from "@/reading";
import type { BookCard, Genre, RecentBookEntry, SavedBookmarkEntry } from "@/reading";
import { READING_REWARD } from "@/rewards";
import { SearchBox } from "@/search-box";
import { SectionTitle } from "@/section-title";
import { Tag } from "@/tag";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";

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
/** Cap disk prefetch per shelf so scrolling stays crisp without inflating RAM. */
const COVER_PREFETCH_COUNT = 8;

type Filter = "all" | "recent" | "bookmarked" | Genre;

type Row =
  | { kind: "shelf"; key: string; genre: Genre | undefined }
  | { kind: "books"; key: string; books: ReadonlyArray<BookCard> }
  | { kind: "recent"; key: string; book: RecentBookEntry }
  | { kind: "bookmark"; key: string; entry: SavedBookmarkEntry };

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
  const prefetch = usePrefetchBook();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("library.bookBy", { title: book.title, author: book.author })}
      onPressIn={() => prefetch(book.id)}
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
  const listed = books.data?.pages[0]?.books;
  const found = listed ?? [];
  // Warm upcoming covers into disk cache only so fast sideways swipes stay crisp with minimal RAM.
  useEffect(() => {
    const first = listed?.[0];
    if (!listed || !first) {
      return;
    }
    const { headers } = coverSource(first.id);
    const urls = listed.slice(0, COVER_PREFETCH_COUNT).map((book) => coverSource(book.id).uri);
    void Image.prefetch(urls, { cachePolicy: "disk", headers }).catch(() => {});
  }, [listed]);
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
          initialNumToRender={5}
          maxToRenderPerBatch={4}
          windowSize={3}
          removeClippedSubviews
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

function RecentRow({ book }: { book: RecentBookEntry }) {
  const { t } = useTranslation();
  const router = useRouter();
  const scrolled = useReadingProgress((state) => state.scrolled[book.chapterId] ?? 0);
  const progress = (book.done + scrolled) / (book.chapters ?? 1);
  const subtitle =
    book.chapter ||
    t("library.chapterOf", { chapter: book.chapterId.split("-")[1] ?? 1, total: book.chapters ?? 1 });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t("library.resumeBook", { title: book.title })}, ${subtitle}`}
      onPress={() => router.navigate({ pathname: "/read/[id]", params: { id: book.chapterId } })}
      className="mb-3 flex-row items-center gap-3 rounded-[18px] border border-line bg-card p-3 active:opacity-80"
    >
      <View className="h-[72px] w-12 overflow-hidden rounded-lg bg-sand">
        <BookCover {...book} small />
      </View>
      <View className="flex-1 gap-1">
        <Text numberOfLines={1} className="font-strong text-[15px] leading-5 text-ink">
          {book.title}
        </Text>
        <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`}>
          {subtitle}
        </Text>
        <View className="mt-1 h-1 overflow-hidden rounded-full bg-sand">
          <Fill value={progress} color="bg-mind" />
        </View>
      </View>
      <Icon name="arrow-right" size={18} color="ink-soft" />
    </Pressable>
  );
}

function BookmarkRow({ entry }: { entry: SavedBookmarkEntry }) {
  const { t } = useTranslation();
  const router = useRouter();
  const removeSavedBook = useReadingProgress((state) => state.removeSavedBook);
  const open = () => {
    if (entry.chapterId) {
      router.navigate({ pathname: "/read/[id]", params: { id: entry.chapterId } });
    } else {
      router.navigate({ pathname: "/read/book/[bookId]", params: { bookId: entry.bookId } });
    }
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("library.bookBy", { title: entry.title, author: entry.author })}
      onPress={open}
      className="mb-3 flex-row items-center gap-3 rounded-[18px] border border-line bg-card p-3 active:opacity-80"
    >
      <View className="h-[72px] w-12 overflow-hidden rounded-lg bg-sand">
        <BookCover id={entry.bookId} title={entry.title} author={entry.author} genre={entry.genre} small />
      </View>
      <View className="flex-1 gap-0.5">
        <Text numberOfLines={1} className="font-strong text-[15px] leading-5 text-ink">
          {entry.title}
        </Text>
        <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`}>
          {entry.chapter ?? entry.author}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("library.bookmarkRemove", { title: entry.title })}
        onPress={() => removeSavedBook(entry.bookId)}
        className="h-12 w-12 items-center justify-center rounded-full active:opacity-60"
      >
        <Icon name="bookmark-check" size={20} color="mind" />
      </Pressable>
    </Pressable>
  );
}

function RecentShelf({ books, onSeeAll }: { books: ReadonlyArray<RecentBookEntry>; onSeeAll: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  if (books.length === 0) {
    return null;
  }
  return (
    <View className="gap-3 pt-5">
      <SectionTitle title={t("library.recent")}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("library.seeAll")}, ${t("library.recent")}`}
          hitSlop={14}
          onPress={onSeeAll}
          className="active:opacity-60"
        >
          <Text className={`text-ink-soft ${TYPE.note}`}>{t("library.seeAll")}</Text>
        </Pressable>
      </SectionTitle>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -MARGIN, flexGrow: 0 }}
        contentContainerStyle={{ gap: 10, paddingHorizontal: MARGIN }}
      >
        {books.slice(0, 6).map((book) => (
          <Pressable
            key={book.id}
            accessibilityRole="button"
            accessibilityLabel={t("library.resumeBook", { title: book.title })}
            onPress={() => router.navigate({ pathname: "/read/[id]", params: { id: book.chapterId } })}
            className="w-[224px] flex-row items-center gap-3 rounded-[18px] border border-line bg-card p-2.5 active:opacity-80"
          >
            <View className="h-[60px] w-10 overflow-hidden rounded-lg bg-sand">
              <BookCover {...book} small />
            </View>
            <View className="flex-1 gap-0.5">
              <Text numberOfLines={1} className="font-strong text-[14px] leading-5 text-ink">
                {book.title}
              </Text>
              <Text numberOfLines={1} className={`text-ink-soft ${TYPE.label}`}>
                {book.chapter || book.author}
              </Text>
            </View>
            <Icon name="arrow-right" size={16} color="ink-soft" />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function BookmarkedShelf({
  entries,
  onSeeAll,
}: {
  entries: ReadonlyArray<SavedBookmarkEntry>;
  onSeeAll: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  if (entries.length === 0) {
    return null;
  }
  return (
    <View className="gap-3 pt-5">
      <SectionTitle title={t("library.bookmarked")}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("library.seeAll")}, ${t("library.bookmarked")}`}
          hitSlop={14}
          onPress={onSeeAll}
          className="active:opacity-60"
        >
          <Text className={`text-ink-soft ${TYPE.note}`}>{t("library.seeAll")}</Text>
        </Pressable>
      </SectionTitle>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -MARGIN, flexGrow: 0 }}
        contentContainerStyle={{ gap: 10, paddingHorizontal: MARGIN }}
      >
        {entries.slice(0, 6).map((entry) => (
          <Pressable
            key={entry.bookId}
            accessibilityRole="button"
            accessibilityLabel={t("library.bookBy", { title: entry.title, author: entry.author })}
            onPress={() =>
              entry.chapterId
                ? router.navigate({ pathname: "/read/[id]", params: { id: entry.chapterId } })
                : router.navigate({ pathname: "/read/book/[bookId]", params: { bookId: entry.bookId } })
            }
            className="w-[224px] flex-row items-center gap-3 rounded-[18px] border border-line bg-card p-2.5 active:opacity-80"
          >
            <View className="h-[60px] w-10 overflow-hidden rounded-lg bg-sand">
              <BookCover
                id={entry.bookId}
                title={entry.title}
                author={entry.author}
                genre={entry.genre}
                small
              />
            </View>
            <View className="flex-1 gap-0.5">
              <Text numberOfLines={1} className="font-strong text-[14px] leading-5 text-ink">
                {entry.title}
              </Text>
              <Text numberOfLines={1} className={`text-ink-soft ${TYPE.label}`}>
                {entry.chapter ?? entry.author}
              </Text>
            </View>
            <Icon name="bookmark-check" size={16} color="mind" />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function Filters({
  genres,
  value,
  onChange,
}: {
  genres: ReadonlyArray<Genre>;
  value: Filter;
  onChange: (next: Filter) => void;
}) {
  const { t } = useTranslation();
  const options: Array<Filter> = ["all", "recent", "bookmarked", ...genres];
  const labelFor = (option: Filter) => {
    if (option === "all") {
      return t("library.allPicks");
    }
    if (option === "recent") {
      return t("library.recent");
    }
    if (option === "bookmarked") {
      return t("library.bookmarked");
    }
    return genreText(option, t);
  };
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ marginHorizontal: -MARGIN, flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: MARGIN, paddingVertical: 7 }}
    >
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            hitSlop={{ top: 7, bottom: 7 }}
            onPress={() => onChange(option)}
            className={`min-h-[34px] justify-center rounded-full px-4 ${selected ? "bg-ink" : "bg-sand"}`}
          >
            <Text
              className={`text-[12px] leading-4 ${selected ? "font-strong text-on-ink" : "font-note text-ink-soft"}`}
            >
              {labelFor(option)}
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
  const [filter, setFilter] = useState<Filter>("all");
  const search = useDelayed(typed.trim());
  const shelf = useShelf();
  const recents = useReadingProgress((state) => state.recents);
  const savedBooks = useReadingProgress((state) => state.savedBooks);
  const mergedRecents = mergeRecentEntries(recents, shelf.data?.reading ?? []);

  const genre = filter !== "all" && filter !== "recent" && filter !== "bookmarked" ? filter : undefined;
  const books = useBooks(genre, search);
  const genres = shelf.data?.genres ?? [];
  const total = books.data?.pages[0]?.total ?? 0;
  const browsing = filter === "all" && !search;
  const viewingPersonal = !search && (filter === "recent" || filter === "bookmarked");
  const failed = viewingPersonal ? undefined : books.isError ? books : shelf.isError ? shelf : undefined;

  /** Only while the server is still collecting its first books. */
  const empty = browsing && books.isSuccess && total === 0;
  const rows: Array<Row> =
    !search && filter === "recent"
      ? mergedRecents.map((book) => ({ kind: "recent", key: `r-${book.id}`, book }))
      : !search && filter === "bookmarked"
        ? savedBooks.map((entry) => ({ kind: "bookmark", key: `b-${entry.bookId}`, entry }))
        : browsing
          ? [undefined, ...genres.filter((each) => each !== WITHOUT_ROW)].map((each) => ({
              kind: "shelf",
              key: each ?? "popular",
              genre: each,
            }))
          : rowsOf(books.data?.pages.flatMap((page) => page.books) ?? []);

  /** From far down the page, the tab would otherwise open below what is on screen. */
  const openFilter = (next: Filter) => {
    setFilter(next);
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
        renderItem={({ item }) => {
          if (item.kind === "shelf") {
            return <Shelf genre={item.genre} onOpen={openFilter} />;
          }
          if (item.kind === "recent") {
            return <RecentRow book={item.book} />;
          }
          if (item.kind === "bookmark") {
            return <BookmarkRow entry={item.entry} />;
          }
          return (
            <View
              className={`flex-row pb-5 ${books.isPlaceholderData ? "opacity-40" : ""}`}
              style={{ gap: GAP }}
            >
              {item.books.map((book) => (
                <BookTile key={book.id} book={book} width={cover} />
              ))}
            </View>
          );
        }}
        initialNumToRender={3}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: MARGIN, paddingTop: 8, paddingBottom: 48 }}
        onEndReachedThreshold={1}
        onEndReached={() => {
          if (!browsing && !viewingPersonal && books.hasNextPage && !books.isFetchingNextPage) {
            void books.fetchNextPage();
          }
        }}
        ListHeaderComponent={
          <>
            {search ? null : (
              <>
                <KeepReading
                  books={shelf.data?.reading.length ? shelf.data.reading : mergedRecents.slice(0, 1)}
                  margin={MARGIN}
                />
                {browsing ? (
                  <>
                    <RecentShelf books={mergedRecents} onSeeAll={() => openFilter("recent")} />
                    <BookmarkedShelf entries={savedBooks} onSeeAll={() => openFilter("bookmarked")} />
                  </>
                ) : null}
              </>
            )}
            <View
              className={`pb-4 ${!search && (mergedRecents.length > 0 || (browsing && savedBooks.length > 0)) ? "pt-5" : ""}`}
              onLayout={({ nativeEvent }) => setFiltersTop(nativeEvent.layout.y)}
            >
              <Filters genres={genres} value={filter} onChange={setFilter} />
            </View>
            {browsing || failed ? null : (
              <View className="pb-3">
                <SectionTitle
                  title={
                    search
                      ? t("library.results")
                      : filter === "recent"
                        ? t("library.recent")
                        : filter === "bookmarked"
                          ? t("library.bookmarked")
                          : genre
                            ? genreText(genre, t)
                            : ""
                  }
                >
                  {!viewingPersonal && books.isSuccess && !books.isPlaceholderData ? (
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
          ) : !search && filter === "recent" ? (
            <Text className={`py-10 text-center text-ink-soft ${TYPE.body}`}>{t("library.noRecent")}</Text>
          ) : !search && filter === "bookmarked" ? (
            <Text className={`py-10 text-center text-ink-soft ${TYPE.body}`}>
              {t("library.noBookmarked")}
            </Text>
          ) : books.isPending ? (
            <ActivityIndicator colorClassName="accent-ink" size="large" className="py-16" />
          ) : (
            <Text className={`py-10 text-center text-ink-soft ${TYPE.body}`}>
              {t(browsing ? "library.filling" : "library.noMatch")}
            </Text>
          )
        }
        ListFooterComponent={
          !viewingPersonal && books.isFetchingNextPage ? (
            <ActivityIndicator colorClassName="accent-ink" className="py-6" />
          ) : undefined
        }
      />
    </SafeArea>
  );
}
