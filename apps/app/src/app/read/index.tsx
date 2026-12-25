import { Link } from "expo-router";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import { messageOf } from "@/me";
import { useChapters } from "@/reading";
import { TopBar } from "@/top-bar";
import { Button, COINS, ErrorText, Heading, Pill, SafeArea } from "@/ui";

const SPINES = ["bg-mind", "bg-health", "bg-charisma", "bg-strength", "bg-ink"];

export default function ShelfScreen() {
  const { data: chapters, isError, error, refetch } = useChapters();
  return (
    <SafeArea className="flex-1 bg-canvas">
      <TopBar />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Heading>Pick a chapter</Heading>
        <Text className="font-body text-base text-ink-soft">
          Each one earns 2 Mind a day, and its quiz earns 2 more.
        </Text>
        {isError && !chapters ? (
          <>
            <ErrorText>{messageOf(error)}</ErrorText>
            <Button title="Try again" kind="secondary" onPress={() => void refetch()} />
          </>
        ) : null}
        {!chapters && !isError ? <ActivityIndicator color="#111318" /> : null}
        {chapters?.map((chapter, index) => (
          <Link
            key={chapter.id}
            href={{ pathname: "/read/[id]", params: { id: chapter.id } }}
            accessibilityRole="button"
          >
            <View className="w-full flex-row items-center gap-4 rounded-[20px] border border-b-2 border-line bg-card p-4">
              <View className={`h-20 w-14 justify-between rounded-md p-2 ${SPINES[index % SPINES.length]}`}>
                <Text className="font-headline text-xl text-white">
                  {chapter.title.replace(/^The /, "").slice(0, 1)}
                </Text>
                <View className="h-0.5 w-6 bg-white/60" />
              </View>
              <View className="flex-1 gap-1">
                <Text className="font-strong text-base text-ink">{chapter.title}</Text>
                <Text className="font-body text-sm text-ink-soft">
                  {chapter.author} · {chapter.chapter}
                </Text>
                <View className="flex-row items-center gap-2 pt-1">
                  <Text className="font-strong text-xs text-ink-soft">{chapter.minutes} min</Text>
                  {chapter.readToday ? (
                    <Pill label="Read today" soft="bg-good-soft" text="text-good" />
                  ) : (
                    <Pill label="+2 Mind" soft={COINS.mind.soft} text={COINS.mind.text} />
                  )}
                </View>
              </View>
            </View>
          </Link>
        ))}
      </ScrollView>
    </SafeArea>
  );
}
