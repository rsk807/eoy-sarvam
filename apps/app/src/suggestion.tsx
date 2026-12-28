import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { BookCover } from "@/book-cover";
import { mergeRecentEntries, useBooks, useReadingProgress, useShelf } from "@/reading";
import { READING_REWARD } from "@/rewards";
import { Icon } from "@/ui";

export type Suggestion = {
  art: ReactNode;
  note: string;
  title: string;
  /** What it pays in Mind, when the title does not say so. */
  reward?: number;
  action: string;
  onPress: () => void;
};

/** For when there is no book to suggest. */
export const useAnyChapter = (): Suggestion => {
  const { t } = useTranslation();
  const router = useRouter();
  return {
    art: (
      <View className="flex-1 items-center justify-center bg-mind-soft">
        <Icon name="book-open" size={32} color="mind" />
      </View>
    ),
    note: t("home.nextUp"),
    title: t("common.readFor", { points: READING_REWARD, coin: t("coins.mind") }),
    action: t("home.read"),
    onPress: () => router.navigate("/read"),
  };
};

/** The book they are reading, or one to start with. */
export const useSuggestion = (): Suggestion | undefined => {
  const { t } = useTranslation();
  const router = useRouter();
  const anyChapter = useAnyChapter();
  const shelf = useShelf();
  const recents = useReadingProgress((state) => state.recents);
  const [resume] = mergeRecentEntries(recents, shelf.data?.reading ?? []);
  const books = useBooks(undefined, "");
  const pick = books.data?.pages[0]?.books[0];

  // Otherwise a second suggestion would replace the first one while they are reaching for it.
  if (!resume && (shelf.isLoading || books.isLoading)) {
    return undefined;
  }
  if (resume) {
    return {
      art: <BookCover {...resume} />,
      note: resume.chapter ? `${t("home.keepReading")} · ${resume.chapter}` : t("home.keepReading"),
      title: resume.title,
      reward: READING_REWARD,
      action: t("home.read"),
      onPress: () => router.navigate({ pathname: "/read/[id]", params: { id: resume.chapterId } }),
    };
  }
  return pick
    ? {
        ...anyChapter,
        art: <BookCover {...pick} />,
        onPress: () => router.navigate({ pathname: "/read/book/[bookId]", params: { bookId: pick.id } }),
      }
    : anyChapter;
};
