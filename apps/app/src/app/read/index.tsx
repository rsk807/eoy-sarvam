import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { BookCover } from "@/book-cover";
import { Page, RoundButton, TYPE, useGoBack } from "@/design";
import { messageOf, useMe } from "@/me";
import { COMING_SOON, GENRES, bookOf } from "@/mock/books";
import { todaysPick, useChapters, useReadingProgress } from "@/reading";
import type { Chapter } from "@/reading";
import { READING_REWARD } from "@/rewards";
import { Button, ErrorText } from "@/ui";

const SHORT_MINUTES = 5;
const FILTERS = ["All Picks", ...GENRES, "Short Reads"] as const;
type Filter = (typeof FILTERS)[number];

const matches = (chapter: Chapter, filter: Filter) =>
  filter === "All Picks" ||
  (filter === "Short Reads" ? chapter.minutes <= SHORT_MINUTES : bookOf(chapter.id).genre === filter);

function SectionTitle({ title, right, blue = false }: { title: string; right?: string; blue?: boolean }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text
        accessibilityRole="header"
        className="font-strong text-[12px] uppercase leading-4 tracking-[0.6px] text-ink-soft"
      >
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

function HeroCard({ chapter, progress, isPick }: { chapter: Chapter; progress: number; isPick: boolean }) {
  const router = useRouter();
  const started = progress > 0;
  const open = () =>
    router.push({ pathname: started ? "/read/[id]" : "/read/[id]/intro", params: { id: chapter.id } });
  return (
    <Pressable
      accessible={false}
      onPress={open}
      className="flex-row items-center gap-4 rounded-2xl border border-line bg-card p-4 shadow-sm"
    >
      <View className="h-[132px] w-[88px] overflow-hidden rounded-xl bg-sand">
        <BookCover {...chapter} small />
      </View>
      <View className="flex-1">
        {isPick ? (
          <View className="mb-1.5 self-start rounded-full bg-mind-soft px-2.5 py-0.5">
            <Text className="font-strong text-[11px] leading-4 text-mind">{"Today's Pick"}</Text>
          </View>
        ) : null}
        <Text numberOfLines={2} className="font-headline text-[18px] leading-6 text-ink">
          {chapter.title}
        </Text>
        <Text numberOfLines={1} className="mt-0.5 font-body text-[12px] leading-4 text-ink-soft">
          {chapter.author} · {chapter.chapter}
        </Text>
        <View className="mt-3 h-1.5 overflow-hidden rounded-full bg-sand">
          <View className="h-full rounded-full bg-mind" style={{ width: `${progress * 100}%` }} />
        </View>
        <View className="mt-3 flex-row items-center justify-between">
          <Text className="font-code-soft text-[12px] leading-4 text-ink-soft">
            ~{Math.max(1, Math.ceil(chapter.minutes * (1 - progress)))} min{started ? " left" : ""}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${started ? "Resume" : "Start"} ${chapter.title}`}
            hitSlop={10}
            onPress={open}
            className="rounded-full bg-mind px-4 py-1.5 active:opacity-80"
          >
            <Text className="font-strong text-[12px] leading-4 text-white">
              {started ? "Resume" : "Start"}
            </Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

function BookCard({ chapter }: { chapter: Chapter }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${chapter.title} by ${chapter.author}, ${chapter.minutes} minutes`}
      onPress={() => router.push({ pathname: "/read/[id]/intro", params: { id: chapter.id } })}
      className="w-[48%] rounded-2xl border border-line bg-card p-3 shadow-sm active:opacity-80"
    >
      <View className="mb-3 overflow-hidden rounded-xl bg-sand" style={{ aspectRatio: 2 / 3 }}>
        <BookCover {...chapter} />
      </View>
      <Text className="mb-1 font-strong text-[11px] leading-4 text-mind">{bookOf(chapter.id).genre}</Text>
      <Text numberOfLines={2} className="font-headline text-[14px] leading-5 text-ink">
        {chapter.title}
      </Text>
      <Text numberOfLines={1} className="mt-0.5 font-body text-[12px] leading-4 text-ink-soft">
        {chapter.author}
      </Text>
      <View className="flex-1 justify-end">
        <View className="mt-3 flex-row items-center justify-between border-t border-line pt-3">
          <Text className="font-code-soft text-[11px] leading-4 text-ink-soft">~{chapter.minutes} min</Text>
          <Text
            className={`font-code text-[11px] leading-4 ${chapter.readToday ? "text-good" : "text-mind"}`}
          >
            {chapter.readToday ? "Read" : `+${READING_REWARD} Mind`}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function ComingSoonCard() {
  return (
    <View
      accessible
      accessibilityLabel={`${COMING_SOON.title}, coming soon`}
      className="w-[48%] rounded-2xl border border-line bg-card p-3 shadow-sm"
    >
      <View className="mb-3 overflow-hidden rounded-xl bg-sand" style={{ aspectRatio: 2 / 3 }}>
        <BookCover {...COMING_SOON} />
      </View>
      <Text numberOfLines={2} className="font-headline text-[14px] leading-5 text-ink">
        {COMING_SOON.title}
      </Text>
      <View className="flex-1 justify-end">
        <View className="mt-3 self-start rounded-full bg-sand px-2.5 py-1">
          <Text className="font-strong text-[11px] leading-4 text-ink-soft">Coming soon</Text>
        </View>
      </View>
    </View>
  );
}

function Library({ chapters, filter }: { chapters: Array<Chapter>; filter: Filter }) {
  const progress = useReadingProgress((state) => state.progress);
  const pick = todaysPick(chapters);
  const begun = chapters.find(({ id, readToday }) => !readToday && (progress[id] ?? 0) > 0);
  const hero = filter === "All Picks" ? (begun ?? pick) : undefined;
  const heroProgress = hero ? (progress[hero.id] ?? 0) : 0;
  const shown = chapters.filter((chapter) => chapter !== hero && matches(chapter, filter));
  const count = filter === "All Picks" ? chapters.length : shown.length;
  return (
    <>
      {hero ? (
        <View className="mb-6 gap-2.5">
          <SectionTitle
            title={begun ? "Continue Reading" : "Start Reading"}
            right={begun ? `${Math.round(heroProgress * 100)}% complete` : undefined}
            blue
          />
          <HeroCard chapter={hero} progress={begun ? heroProgress : 0} isPick={hero === pick} />
        </View>
      ) : null}
      <View className="gap-3">
        <SectionTitle
          title={hero ? "Recommended Next" : filter}
          right={`${count} ${count === 1 ? "title" : "titles"}`}
        />
        <View className="flex-row flex-wrap justify-between gap-y-3.5">
          {shown.map((chapter) => (
            <BookCard key={chapter.id} chapter={chapter} />
          ))}
          {filter === "All Picks" ? <ComingSoonCard /> : null}
        </View>
        {shown.length === 0 ? (
          <Text className={`py-6 text-center text-ink-soft ${TYPE.body}`}>Nothing here yet.</Text>
        ) : null}
      </View>
    </>
  );
}

export default function ShelfScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const [filter, setFilter] = useState<Filter>("All Picks");
  const { data: chapters, isError, error, refetch, isFetching } = useChapters();
  const working = useMe().data?.agent.working === true;
  return (
    <Page
      gap={0}
      footer={
        <View className="pb-2">
          <Button title="Open Quick Quiz Instead" onPress={() => router.push("/skill")} />
        </View>
      }
    >
      <View className="mb-5 flex-row items-center justify-between">
        <RoundButton icon="arrow-left" label="Back" size={40} onPress={goBack} />
        <View className="flex-row items-center gap-1.5 rounded-full border border-mind/20 bg-mind-soft px-3 py-1">
          <View className="h-2 w-2 rounded-full bg-mind" />
          <Text className="font-code text-[12px] leading-4 text-mind">+{READING_REWARD} Mind / chapter</Text>
        </View>
      </View>

      <View className="mb-4 gap-1">
        <Text accessibilityRole="header" className="font-headline text-[24px] leading-8 text-ink">
          Focus Library
        </Text>
        <Text className="font-body text-[14px] leading-5 text-ink-soft">
          {working
            ? "Curated short reads while your agent builds."
            : "Curated short reads for a quiet break."}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="-mr-5 mb-5"
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: 8, paddingBottom: 8, paddingRight: 20 }}
      >
        {FILTERS.map((item) => {
          const selected = item === filter;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              hitSlop={{ top: 8, bottom: 8 }}
              onPress={() => setFilter(item)}
              className={`h-[34px] justify-center rounded-full border px-4 ${selected ? "border-ink bg-ink" : "border-line bg-card"}`}
            >
              <Text
                className={`text-[12px] leading-4 ${selected ? "font-strong text-white" : "font-note text-ink-soft"}`}
              >
                {item}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {chapters ? (
        <Library chapters={chapters} filter={filter} />
      ) : isError ? (
        <View className="gap-4 py-8">
          <ErrorText>{messageOf(error)}</ErrorText>
          <Button title="Try again" kind="secondary" busy={isFetching} onPress={() => void refetch()} />
        </View>
      ) : (
        <ActivityIndicator color="#111318" size="large" className="py-16" />
      )}
    </Page>
  );
}
