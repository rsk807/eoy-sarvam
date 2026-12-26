import { randomUUID } from "expo-crypto";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";

import { useIdeas, useSendChallenge } from "@/challenge";
import type { Idea } from "@/challenge";
import { RoundButton, TYPE, useGoBack } from "@/design";
import { useFriends } from "@/friends";
import { messageOf } from "@/me";
import { QueryGate } from "@/me-gate";
import { Button, COINS, ErrorText, Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

const IDEA_ICONS: Record<Idea["id"], IconName> = {
  stretch: "dumbbell",
  water: "droplet",
  walk: "footprints",
  write: "book-open",
};
/** The send button moves up with the keyboard, and the text field has to stay above it. */
const FOOTER_SPACE = 104;
/** The longest text the server takes. */
const MAX_LENGTH = 500;

function IdeaRow({ idea, chosen, onPress }: { idea: Idea; chosen: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={idea.title}
      accessibilityState={{ checked: chosen }}
      onPress={onPress}
      className={`min-h-[64px] flex-row items-center gap-3.5 rounded-[20px] bg-card px-4 py-3 active:opacity-80 ${chosen ? "border-2 border-ink" : "border-2 border-line"}`}
    >
      <Icon name={IDEA_ICONS[idea.id]} size={22} color={COINS[idea.currency].color} />
      <Text className="flex-1 font-strong text-[15px] leading-[22px] text-ink">{idea.title}</Text>
      <View
        className={`h-6 w-6 items-center justify-center rounded-full ${chosen ? "bg-ink" : "border-2 border-line-deep"}`}
      >
        {chosen ? <Icon name="check" size={14} color="on-ink" strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}

function Sent({ username, title }: { username: string; title: string }) {
  const goBack = useGoBack();
  return (
    <View className="flex-1 justify-between px-5 pb-6">
      <View className="flex-1 items-center justify-center gap-3">
        <View className="h-20 w-20 items-center justify-center rounded-full bg-good-soft">
          <Icon name="check" size={36} color="good" />
        </View>
        <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
          Challenge sent
        </Text>
        <Text className={`text-center text-ink-soft ${TYPE.body}`}>
          {`@${username}'s break is paused until they do it or skip it.`}
        </Text>
        <Text className="text-center font-strong text-[15px] leading-[22px] text-ink">{title}</Text>
      </View>
      <Button title="Done" onPress={goBack} />
    </View>
  );
}

function Pick({ username, ideas }: { username: string; ideas: ReadonlyArray<Idea> }) {
  const { t } = useTranslation();
  const send = useSendChallenge();
  const [chosen, setChosen] = useState(ideas[0]?.id);
  const [words, setWords] = useState("");
  const typed = words.trim();
  if (send.data) {
    return <Sent username={username} title={send.data.title} />;
  }
  const submit = () => {
    const base = { key: randomUUID(), username };
    if (typed) {
      send.mutate({ ...base, words: typed });
    } else if (chosen) {
      send.mutate({ ...base, idea: chosen });
    }
  };
  return (
    <>
      <KeyboardAwareScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        bottomOffset={FOOTER_SPACE}
        contentContainerStyle={{ gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 }}
      >
        <View className="gap-1 pb-3">
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
            Challenge @{username}
          </Text>
          <Text className={`text-ink-soft ${TYPE.body}`}>They need a photo to prove it.</Text>
        </View>
        <View accessibilityRole="radiogroup" className="gap-2.5">
          {ideas.map((idea) => (
            <IdeaRow
              key={idea.id}
              idea={idea}
              chosen={!typed && idea.id === chosen}
              onPress={() => {
                setWords("");
                setChosen(idea.id);
              }}
            />
          ))}
        </View>
        <View
          className={`min-h-[64px] flex-row items-center gap-3.5 rounded-[20px] border-2 bg-card px-4 ${typed ? "border-ink" : "border-line"}`}
        >
          <Icon name="pencil" color="ink-soft" />
          <TextInput
            value={words}
            onChangeText={setWords}
            editable={!send.isPending}
            multiline
            maxLength={MAX_LENGTH}
            placeholder="Or write your own"
            placeholderTextColorClassName="accent-ink-soft"
            accessibilityLabel="Write your own challenge"
            className="max-h-32 flex-1 py-3 font-body text-[15px] leading-[22px] text-ink"
          />
        </View>
      </KeyboardAwareScrollView>
      <KeyboardStickyView>
        <View className="gap-3 bg-canvas px-5 pb-4 pt-2">
          {send.isError ? <ErrorText>{messageOf(send.error, t)}</ErrorText> : null}
          <Button
            title={send.isPending ? "Sending…" : "Send challenge"}
            disabled={!typed && !chosen}
            busy={send.isPending}
            onPress={submit}
          />
        </View>
      </KeyboardStickyView>
    </>
  );
}

export default function NewChallengeScreen() {
  const goBack = useGoBack();
  const { username = "" } = useLocalSearchParams<{ username: string }>();
  const ideas = useIdeas();
  const left = useFriends().data?.friends.find((friend) => friend.username === username)?.challengesLeft;
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between px-5 py-3">
        <RoundButton icon="arrow-left" label="Back" onPress={goBack} />
        {left === undefined ? null : (
          <View className="rounded-full bg-sand px-3 py-1.5">
            <Text className={`text-ink ${TYPE.note}`}>{left} left today</Text>
          </View>
        )}
      </View>
      <QueryGate query={ideas}>{(data) => <Pick username={username} ideas={data.ideas} />}</QueryGate>
    </SafeArea>
  );
}
