import { useRouter } from "expo-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { CARD, RoundButton, TYPE, useGoBack } from "@/design";
import {
  useAcceptFriend,
  useAskFriend,
  useBreaks,
  useFriends,
  useMuteFriend,
  useRemoveFriend,
  useSetSharing,
} from "@/friends";
import type { Friend, Friends } from "@/friends";
import { CURRENCIES, messageOf } from "@/me";
import { QueryGate } from "@/me-gate";
import { Flame, initialsOf } from "@/player";
import { SwitchRow } from "@/switch-row";
import { Button, COINS, ErrorText, Icon, SafeArea, SmallButton } from "@/ui";
import { USERNAME_INPUT_LENGTH, cleanUsername, isUsername } from "@/username";

/** Picked from the name, so a friend always has the same one. */
const colorOf = (username: string) => {
  const sum = username.split("").reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return COINS[CURRENCIES[sum % CURRENCIES.length] ?? "mind"];
};

function Person({
  username,
  note,
  highlight = false,
  children,
}: {
  username: string;
  note: string | undefined;
  /** For a friend on a break, who has a card of their own. */
  highlight?: boolean;
  children: ReactNode;
}) {
  const { soft, text } = colorOf(username);
  return (
    <View
      className={`min-h-[68px] flex-row items-center gap-3 py-2.5 ${highlight ? "" : "border-t border-line"}`}
    >
      <View className={`h-11 w-11 items-center justify-center rounded-full ${soft}`}>
        <Text allowFontScaling={false} className={`font-headline text-[14px] leading-5 ${text}`}>
          {initialsOf(username)}
        </Text>
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className="font-strong text-[15px] leading-[22px] text-ink">
          @{username}
        </Text>
        {note ? (
          <Text className={`${highlight ? "text-strength" : "text-ink-soft"} ${TYPE.note}`}>{note}</Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** A row's icon button, without the outline that would make a list noisy. */
function RowAction({
  icon,
  label,
  busy,
  onPress,
}: {
  icon: "ellipsis" | "x";
  label: string;
  busy: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      className={`-mr-3 h-12 w-12 items-center justify-center active:opacity-60 ${busy ? "opacity-50" : ""}`}
    >
      <Icon name={icon} color="ink-soft" />
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="pt-6">
      <Text accessibilityRole="header" className="pb-2 font-title text-[18px] leading-6 text-ink">
        {title}
      </Text>
      {children}
    </View>
  );
}

function AddFriend() {
  const { t } = useTranslation();
  const [username, setUsername] = useState("");
  const ask = useAskFriend();
  const send = () => {
    if (isUsername(username) && !ask.isPending) {
      ask.mutate(username, { onSuccess: () => setUsername("") });
    }
  };
  return (
    <View className="gap-3 pt-5">
      <TextInput
        autoFocus
        value={username ? `@${username}` : ""}
        onChangeText={(text) => {
          ask.reset();
          setUsername(cleanUsername(text));
        }}
        onSubmitEditing={send}
        submitBehavior="submit"
        returnKeyType="send"
        placeholder="@their_username"
        placeholderTextColorClassName="accent-ink-soft"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        maxLength={USERNAME_INPUT_LENGTH}
        accessibilityLabel="Your friend's username"
        className="min-h-[56px] rounded-2xl border border-line-deep bg-card px-4 py-3 font-body text-[17px] text-ink focus:border-mind"
      />
      {ask.isError ? <ErrorText>{messageOf(ask.error, t)}</ErrorText> : null}
      <Button title="Add friend" disabled={!isUsername(username)} busy={ask.isPending} onPress={send} />
    </View>
  );
}

const SENT = {
  open: "Has your challenge now",
  done: "Did your challenge",
  skipped: "Skipped your challenge",
};

/** Nothing for most friends, because the flame already shows their streak. */
const noteFor = ({ streak, muted, sent }: Friend) =>
  muted ? "Muted" : sent ? SENT[sent] : streak === 0 ? "No streak yet" : undefined;

type FriendRowProps = {
  friend: Friend;
  busy: boolean;
  onMute: (muted: boolean) => void;
  onRemove: () => void;
};

function FriendMenu({ friend: { username, muted }, busy, onMute, onRemove }: FriendRowProps) {
  const confirmRemove = () =>
    Alert.alert(`Remove @${username}?`, "You won't see each other's streaks any more.", [
      { text: "Keep", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: onRemove },
    ]);
  return (
    <RowAction
      icon="ellipsis"
      label={`Mute or remove @${username}`}
      busy={busy}
      onPress={() =>
        Alert.alert(
          `@${username}`,
          muted
            ? "You get no challenges from them, and they aren't told."
            : "Mute them to get no more challenges. They aren't told.",
          [
            { text: "Remove", style: "destructive", onPress: confirmRemove },
            { text: "Cancel", style: "cancel" },
            { text: muted ? "Unmute" : "Mute", onPress: () => onMute(!muted) },
          ],
          { cancelable: true },
        )
      }
    />
  );
}

function FriendRow(props: FriendRowProps) {
  const { username, streak, muted } = props.friend;
  return (
    <Person username={username} note={noteFor(props.friend)}>
      {muted ? <Icon name="bell-off" size={18} color="ink-soft" /> : null}
      {streak > 0 ? <Flame streak={streak} /> : null}
      <FriendMenu {...props} />
    </Person>
  );
}

function OnBreakCard(props: FriendRowProps) {
  const router = useRouter();
  const { username, streak, challengesLeft } = props.friend;
  return (
    <View className={`px-4 pb-4 pt-1.5 ${CARD}`}>
      <Person username={username} note="On a break" highlight>
        {streak > 0 ? <Flame streak={streak} /> : null}
        <FriendMenu {...props} />
      </Person>
      <Button
        title={challengesLeft > 0 ? "Challenge" : "No challenges left today"}
        disabled={challengesLeft === 0}
        onPress={() => router.navigate({ pathname: "/challenge/new", params: { username } })}
      />
    </View>
  );
}

function Sharing({ sharing }: { sharing: boolean }) {
  const { t } = useTranslation();
  const change = useSetSharing();
  return (
    <View className="gap-2 px-5 pb-5 pt-2">
      {change.isError ? <ErrorText>{messageOf(change.error, t)}</ErrorText> : null}
      <SwitchRow
        title="Show when I'm on a break"
        note="Friends can challenge you. They never see which app."
        on={change.isPending ? change.variables : sharing}
        busy={change.isPending}
        onChange={(on) => change.mutate(on)}
      />
    </View>
  );
}

function People({ data: { friends, requests, asked } }: { data: Friends }) {
  const { t } = useTranslation();
  const accept = useAcceptFriend();
  const remove = useRemoveFriend();
  const mute = useMuteFriend();
  const breaks = useBreaks(friends.length > 0).data ?? [];
  const problem = accept.error ?? remove.error ?? mute.error;
  const removing = (username: string) => remove.isPending && remove.variables === username;
  const accepting = (username: string) => accept.isPending && accept.variables === username;
  const rowFor = (friend: Friend) => ({
    friend,
    busy: removing(friend.username) || (mute.isPending && mute.variables.username === friend.username),
    onMute: (muted: boolean) => mute.mutate({ username: friend.username, muted }),
    onRemove: () => remove.mutate(friend.username),
  });
  // Someone who was just challenged is not on that break any more.
  const onBreak = friends.filter(({ username, sent }) => breaks.includes(username) && sent !== "open");
  const others = friends.filter((friend) => !onBreak.includes(friend));
  return (
    <>
      {problem ? (
        <View className="pt-4">
          <ErrorText>{messageOf(problem, t)}</ErrorText>
        </View>
      ) : null}
      {requests.length > 0 ? (
        <Section title="Requests">
          {requests.map((username) => (
            <Person key={username} username={username} note="Wants to be friends">
              <SmallButton
                title="Accept"
                label={`Accept @${username}`}
                busy={accepting(username)}
                onPress={() => accept.mutate(username)}
              />
              <RowAction
                icon="x"
                label={`Decline @${username}`}
                busy={removing(username) || accepting(username)}
                onPress={() => remove.mutate(username)}
              />
            </Person>
          ))}
        </Section>
      ) : null}
      {onBreak.length > 0 ? (
        <View className="gap-3 pt-5">
          {onBreak.map((friend) => (
            <OnBreakCard key={friend.username} {...rowFor(friend)} />
          ))}
        </View>
      ) : null}
      {others.length > 0 ? (
        <View className="pt-5">
          {others.map((friend) => (
            <FriendRow key={friend.username} {...rowFor(friend)} />
          ))}
        </View>
      ) : null}
      {asked.length > 0 ? (
        <Section title="Waiting for them">
          {asked.map((username) => (
            <Person key={username} username={username} note="Hasn't answered yet">
              <RowAction
                icon="x"
                label={`Take back the request to @${username}`}
                busy={removing(username)}
                onPress={() => remove.mutate(username)}
              />
            </Person>
          ))}
        </Section>
      ) : null}
    </>
  );
}

export default function FriendsScreen() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const query = useFriends();
  const [adding, setAdding] = useState(false);
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between px-5 py-3">
        <RoundButton icon="arrow-left" label="Back" onPress={goBack} />
        <RoundButton
          icon={adding ? "x" : "user-plus"}
          label={adding ? "Stop adding" : "Add a friend"}
          onPress={() => setAdding(!adding)}
        />
      </View>
      <QueryGate query={query}>
        {(data) => {
          const alone = [data.friends, data.requests, data.asked].every((people) => people.length === 0);
          return (
            <>
              <KeyboardAwareScrollView
                className="flex-1"
                keyboardShouldPersistTaps="handled"
                bottomOffset={80}
                contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 }}
              >
                <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
                  Friends
                </Text>
                {alone ? (
                  <Text className={`pt-1 text-ink-soft ${TYPE.body}`}>
                    Add someone by their username. You see each other&apos;s streaks once they accept.
                  </Text>
                ) : null}
                {query.isError ? (
                  <View className="pt-4">
                    <ErrorText>{messageOf(query.error, t)}</ErrorText>
                  </View>
                ) : null}
                {adding ? <AddFriend /> : null}
                {alone && !adding ? (
                  <View className="pt-6">
                    <Button title="Add a friend" icon="user-plus" onPress={() => setAdding(true)} />
                  </View>
                ) : null}
                <People data={data} />
              </KeyboardAwareScrollView>
              <Sharing sharing={data.sharing} />
            </>
          );
        }}
      </QueryGate>
    </SafeArea>
  );
}
