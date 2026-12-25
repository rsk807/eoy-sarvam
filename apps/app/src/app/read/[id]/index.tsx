import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import { ListenBar } from "@/listen-bar";
import { messageOf } from "@/me";
import { useChapter, useFinishChapter } from "@/reading";
import { TopBar } from "@/top-bar";
import { Button, ErrorText, SafeArea } from "@/ui";

export default function ReaderScreen() {
  useKeepAwake();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: chapter, isError, error, refetch } = useChapter(id);
  const finish = useFinishChapter(id);

  if (!chapter) {
    return (
      <SafeArea className="flex-1 bg-canvas">
        <TopBar />
        <View className="flex-1 justify-center gap-4 p-8">
          {isError ? (
            <>
              <ErrorText>{messageOf(error)}</ErrorText>
              <Button title="Try again" kind="secondary" onPress={() => void refetch()} />
            </>
          ) : (
            <ActivityIndicator color="#111318" size="large" />
          )}
        </View>
      </SafeArea>
    );
  }

  // Coins are only mentioned at the end, so nothing interrupts the reading.
  return (
    <SafeArea className="flex-1 bg-canvas">
      <TopBar>
        <Text numberOfLines={1} className="font-strong text-sm text-ink-soft">
          {chapter.title}
        </Text>
      </TopBar>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32, gap: 20 }}
      >
        <View className="gap-1 pb-2">
          <Text accessibilityRole="header" className="font-reader text-3xl leading-10 text-ink">
            {chapter.chapter}
          </Text>
          <Text className="font-body text-sm text-ink-soft">{chapter.author}</Text>
        </View>
        {chapter.paragraphs.map((paragraph, index) => (
          <Text key={index} selectable className="font-reader text-[19px] leading-8 text-ink">
            {paragraph}
          </Text>
        ))}
        <View className="gap-3 pt-4">
          {finish.isError ? <ErrorText>{messageOf(finish.error)}</ErrorText> : null}
          {finish.isSuccess ? (
            <Text accessibilityLiveRegion="polite" className="text-center font-strong text-base text-good">
              {finish.data.earned > 0
                ? `You earned ${finish.data.earned} Mind.`
                : "You already earned Mind for this chapter today."}
            </Text>
          ) : (
            <Button
              title="I finished it"
              icon="check"
              busy={finish.isPending}
              onPress={() => finish.mutate()}
            />
          )}
          <Button
            title="Take the quiz"
            kind={finish.isSuccess ? "primary" : "secondary"}
            onPress={() => router.push({ pathname: "/read/[id]/quiz", params: { id } })}
          />
        </View>
      </ScrollView>
      <View className="px-4 pb-3 pt-2">
        <ListenBar id={id} parts={chapter.audioParts} />
      </View>
    </SafeArea>
  );
}
