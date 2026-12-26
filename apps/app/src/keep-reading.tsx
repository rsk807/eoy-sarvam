import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";

import { BookCover } from "@/book-cover";
import { TYPE } from "@/design";
import { messageOf } from "@/me";
import { Fill } from "@/motion";
import { coverSource, useLeaveBook, useReadingProgress } from "@/reading";
import type { BookInProgress } from "@/reading";
import { SectionTitle } from "@/section-title";
import { ErrorText, Icon } from "@/ui";

type CardProps = { book: BookInProgress; busy: boolean; onRemove: () => void };

const useProgress = ({ chapterId, chapters, chapterMinutes, done }: BookInProgress) => {
  const { t } = useTranslation();
  const scrolled = useReadingProgress((state) => state.scrolled[chapterId] ?? 0);
  return {
    progress: (done + scrolled) / (chapters ?? 1),
    /** The number after the book in "1342-7". */
    place: t("library.chapterOf", { chapter: chapterId.split("-")[1] ?? 1, total: chapters ?? 1 }),
    timeLeft: t("library.minutesLeft", {
      minutes: Math.max(1, Math.ceil(chapterMinutes * (1 - scrolled))),
    }),
  };
};

function MenuButton({
  title,
  busy,
  onNight = false,
  onRemove,
}: {
  title: string;
  busy: boolean;
  /** On a picture that is dark in both themes. */
  onNight?: boolean;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t("common.remove")}, ${title}`}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      hitSlop={6}
      onPress={() =>
        Alert.alert(
          t("library.stopTitle", { title }),
          t("library.stopNote"),
          [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("common.remove"), style: "destructive", onPress: onRemove },
          ],
          { cancelable: true },
        )
      }
      className="h-9 w-9 items-center justify-center rounded-full active:opacity-60"
    >
      <Icon name="ellipsis" size={20} color={onNight ? "night-text" : "ink-soft"} />
    </Pressable>
  );
}

/** The book they opened last, on its own cover. */
function CurrentBook({ book, busy, onRemove }: CardProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { progress, place, timeLeft } = useProgress(book);
  return (
    <Pressable
      accessible={false}
      onPress={() => router.navigate({ pathname: "/read/book/[bookId]", params: { bookId: book.id } })}
      className={`overflow-hidden rounded-[24px] bg-night ${busy ? "opacity-50" : ""}`}
    >
      <Image
        source={coverSource(book.id)}
        blurRadius={24}
        contentFit="cover"
        accessible={false}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
      />
      <View className="absolute inset-0 bg-night/60" />
      <View className="flex-row gap-4 p-4">
        <View className="h-[156px] w-[104px] overflow-hidden rounded-xl">
          <BookCover {...book} small />
        </View>
        <View className="flex-1 justify-between gap-3">
          <View>
            <View className="flex-row items-start">
              <Text
                numberOfLines={3}
                className="flex-1 font-headline text-[17px] leading-[22px] text-night-text"
              >
                {book.title}
              </Text>
              <View className="-mr-2 -mt-1.5">
                <MenuButton title={book.title} busy={busy} onNight onRemove={onRemove} />
              </View>
            </View>
            <Text numberOfLines={1} className={`mt-1 text-night-text/70 ${TYPE.note}`}>
              {book.author}
            </Text>
          </View>
          <View className="gap-2.5">
            <View className="gap-1.5">
              <View className="flex-row justify-between gap-2">
                <Text numberOfLines={1} className={`shrink text-night-text/80 ${TYPE.label}`}>
                  {place}
                </Text>
                <Text numberOfLines={1} className={`text-night-text/80 ${TYPE.label}`}>
                  {timeLeft}
                </Text>
              </View>
              <View className="h-1 overflow-hidden rounded-full bg-night-text/25">
                <Fill value={progress} color="bg-night-text" />
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("library.resumeBook", { title: book.title })}
              disabled={busy}
              hitSlop={4}
              onPress={() => router.navigate({ pathname: "/read/[id]", params: { id: book.chapterId } })}
              className="h-10 items-center justify-center rounded-full bg-night-text active:opacity-80"
            >
              <Text className="font-strong text-[14px] leading-5 text-night">{t("library.resume")}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function OtherBook({ book, busy, onRemove }: CardProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { progress, place } = useProgress(book);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t("library.resumeBook", { title: book.title })}, ${place}`}
      disabled={busy}
      onPress={() => router.navigate({ pathname: "/read/[id]", params: { id: book.chapterId } })}
      className={`w-[248px] flex-row items-center gap-3 rounded-[18px] border border-line bg-card p-2.5 active:opacity-80 ${busy ? "opacity-50" : ""}`}
    >
      <View className="h-[66px] w-11 overflow-hidden rounded-lg bg-sand">
        <BookCover {...book} small />
      </View>
      <View className="flex-1 gap-1">
        <Text numberOfLines={1} className="font-strong text-[14px] leading-5 text-ink">
          {book.title}
        </Text>
        <Text numberOfLines={1} className={`text-ink-soft ${TYPE.label}`}>
          {place}
        </Text>
        <View className="mt-1 h-1 overflow-hidden rounded-full bg-sand">
          <Fill value={progress} color="bg-mind" />
        </View>
      </View>
      <MenuButton title={book.title} busy={busy} onRemove={onRemove} />
    </Pressable>
  );
}

/** The books they are in the middle of. The page around it has `margin` on both sides. */
export function KeepReading({ books, margin }: { books: ReadonlyArray<BookInProgress>; margin: number }) {
  const { t } = useTranslation();
  const leave = useLeaveBook();
  const [current, ...others] = books;
  if (!current) {
    return null;
  }
  const propsFor = (book: BookInProgress): CardProps => ({
    book,
    busy: leave.isPending && leave.variables === book.id,
    onRemove: () => leave.mutate(book.id),
  });
  return (
    <View className="gap-3">
      <SectionTitle title={t("home.keepReading")} />
      {leave.isError ? <ErrorText>{messageOf(leave.error, t)}</ErrorText> : null}
      <CurrentBook key={current.id} {...propsFor(current)} />
      {others.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -margin, flexGrow: 0 }}
          contentContainerStyle={{ gap: 10, paddingHorizontal: margin }}
        >
          {others.map((book) => (
            <OtherBook key={book.id} {...propsFor(book)} />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}
