import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { BookCover } from "@/book-cover";
import { rangeText } from "@/i18n/format";
import { useReward } from "@/me";
import { mergeRecentEntries, useBooks, useReadingProgress, useShelf } from "@/reading";
import { READING_REWARD } from "@/rewards";
import { useLanguage, useSettings } from "@/settings";
import { Icon } from "@/ui";
import { useWeek } from "@/week";
import { WeekCard, heightOf } from "@/week-card";

export type Suggestion = {
  art: ReactNode;
  /** When the art does not have the shape of a book. */
  artSize?: { width: number; height: number };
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
  const reward = useReward();
  const router = useRouter();
  return {
    art: (
      <View className="flex-1 items-center justify-center bg-mind-soft">
        <Icon name="book" size={40} />
      </View>
    ),
    note: t("home.nextUp"),
    title: t("common.readFor", { points: reward(READING_REWARD), coin: t("coins.mind") }),
    action: t("home.read"),
    onPress: () => router.navigate("/read"),
  };
};

/** As high as a book cover, so that the dots below stay above the tab bar. */
const SMALL_CARD = { width: 88, height: heightOf("story", 88) };

/** The last weekly card. It is new until they open it, or until Monday ends. */
export const useWeekSuggestion = (): { suggestion?: Suggestion & { isNew: boolean }; isWaiting: boolean } => {
  const { t } = useTranslation();
  const router = useRouter();
  const language = useLanguage();
  const openedWeek = useSettings((settings) => settings.openedWeek);
  const { data, isLoading, failureCount } = useWeek();
  if (!data?.week) {
    // After a first failure the book does not wait any longer.
    return { isWaiting: isLoading && failureCount === 0 };
  }
  const { from, to } = data.week;
  const isNew = data.isNew && from !== openedWeek;
  return {
    isWaiting: false,
    suggestion: {
      isNew,
      art: (
        <View importantForAccessibility="no-hide-descendants">
          <WeekCard week={data.week} width={SMALL_CARD.width} />
        </View>
      ),
      artSize: SMALL_CARD,
      note: isNew ? t("week.sundayEvening") : rangeText(from, to, language, t),
      title: t(isNew ? "week.ready" : "week.title"),
      action: t("week.seeIt"),
      onPress: () => router.navigate("/week"),
    },
  };
};

/** The book they are reading, or one to start with. */
export const useSuggestion = (): Suggestion | undefined => {
  const { t } = useTranslation();
  const reward = useReward();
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
      reward: reward(READING_REWARD),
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
