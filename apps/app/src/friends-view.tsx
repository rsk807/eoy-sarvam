import { useRouter } from "expo-router";
import type { TFunction } from "i18next";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Keyboard, Pressable, Text, TextInput, View } from "react-native";

import { ask } from "@/ask";
import { BreakSharing } from "@/break-sharing";
import { CARD, TYPE } from "@/design";
import {
  useAcceptFriend,
  useAskFriend,
  useBreaks,
  useFriends,
  useMuteFriend,
  useRemoveFriend,
} from "@/friends";
import type { Friend, Friends } from "@/friends";
import { CURRENCIES, messageOf } from "@/me";
import { QueryGate } from "@/me-gate";
import { Flame, initialsOf } from "@/player";
import { TabPage } from "@/tab-bar";
import { TourStop, useStop } from "@/tour-stops";
import { Button, COINS, ErrorText, Icon, SmallButton } from "@/ui";
import { USERNAME_INPUT_LENGTH, cleanUsername, isUsername } from "@/username";

/** No friends, and no requests either way. */
export const hasNobody = ({ friends, requests, asked }: Friends) =>
  [friends, requests, asked].every((people) => people.length === 0);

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
          {`@${username}`}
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
    <View>
      <Text accessibilityRole="header" className="pb-2 font-title text-[18px] leading-6 text-ink">
        {title}
      </Text>
      {children}
    </View>
  );
}

function AddFriend({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [username, setUsername] = useState("");
  const ask = useAskFriend();
  // Putting the keyboard away without typing a name closes the field.
  useEffect(() => {
    const hidden = Keyboard.addListener("keyboardDidHide", () => {
      if (!username) {
        onDone();
      }
    });
    return () => hidden.remove();
  }, [username, onDone]);
  const send = () => {
    if (isUsername(username) && !ask.isPending) {
      ask.mutate(username, { onSuccess: onDone });
    }
  };
  return (
    <View className="gap-3 pt-4">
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
        placeholder={t("start.handleExample")}
        placeholderTextColorClassName="accent-ink-soft"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        maxLength={USERNAME_INPUT_LENGTH}
        accessibilityLabel={t("friends.username")}
        className="min-h-[56px] rounded-2xl border border-line-deep bg-card px-4 py-3 font-body text-[17px] text-ink focus:border-mind"
      />
      {ask.isError ? <ErrorText>{messageOf(ask.error, t)}</ErrorText> : null}
      <Button title={t("friends.add")} disabled={!isUsername(username)} busy={ask.isPending} onPress={send} />
    </View>
  );
}

/** Ends the list, in the shape of one more friend. */
function AddRow({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      ref={useStop("addFriend")}
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[68px] flex-row items-center gap-3 border-t border-line py-2.5 active:opacity-60"
    >
      <View className="h-11 w-11 items-center justify-center rounded-full border border-dashed border-line-deep">
        <Icon name="plus" color="ink-soft" />
      </View>
      <Text className="flex-1 font-strong text-[15px] leading-[22px] text-ink-soft">{t("friends.add")}</Text>
    </Pressable>
  );
}

const SENT = {
  open: "friends.hasChallenge",
  done: "friends.didChallenge",
  skipped: "friends.skippedChallenge",
} as const;

/** Nothing for most friends, because the flame already shows their streak. */
const noteFor = ({ streak, muted, sent }: Friend, t: TFunction) =>
  muted ? t("friends.muted") : sent ? t(SENT[sent]) : streak === 0 ? t("friends.noStreak") : undefined;

type FriendRowProps = {
  friend: Friend;
  busy: boolean;
  onMute: (muted: boolean) => void;
  onRemove: () => void;
};

function FriendMenu({ friend: { username, muted }, busy, onMute, onRemove }: FriendRowProps) {
  const { t } = useTranslation();
  const confirmRemove = () =>
    ask({
      title: t("friends.removeTitle", { username }),
      text: t("friends.removeText"),
      stay: t("friends.keep"),
      go: t("common.remove"),
      onGo: onRemove,
    });
  return (
    <RowAction
      icon="ellipsis"
      label={t("friends.menu", { username })}
      busy={busy}
      onPress={() =>
        ask({
          title: `@${username}`,
          text: t(muted ? "friends.mutedText" : "friends.muteText"),
          stay: t(muted ? "friends.unmute" : "friends.mute"),
          onStay: () => onMute(!muted),
          go: t("common.remove"),
          onGo: confirmRemove,
          pose: { arm: "wave" },
        })
      }
    />
  );
}

function FriendRow(props: FriendRowProps) {
  const { t } = useTranslation();
  const { username, streak, muted } = props.friend;
  return (
    <Person username={username} note={noteFor(props.friend, t)}>
      {muted ? <Icon name="bell-off" size={18} color="ink-soft" /> : null}
      {streak > 0 ? <Flame streak={streak} /> : null}
      <FriendMenu {...props} />
    </Person>
  );
}

function OnBreakCard(props: FriendRowProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { username, streak, challengesLeft } = props.friend;
  return (
    <View className={`px-4 pb-4 pt-1.5 ${CARD}`}>
      <Person username={username} note={t("friends.onBreak")} highlight>
        {streak > 0 ? <Flame streak={streak} /> : null}
        <FriendMenu {...props} />
      </Person>
      <Button
        title={t(challengesLeft > 0 ? "friends.challenge" : "friends.noChallengesLeft")}
        disabled={challengesLeft === 0}
        onPress={() => router.navigate({ pathname: "/challenge/new", params: { username } })}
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
    <View className="gap-6">
      {problem ? <ErrorText>{messageOf(problem, t)}</ErrorText> : null}
      {onBreak.length > 0 ? (
        <View className="gap-3">
          {onBreak.map((friend) => (
            <OnBreakCard key={friend.username} {...rowFor(friend)} />
          ))}
        </View>
      ) : null}
      {requests.length > 0 ? (
        <Section title={t("friends.requests")}>
          {requests.map((username) => (
            <Person key={username} username={username} note={t("friends.wantsToBe")}>
              <SmallButton
                title={t("friends.accept")}
                label={t("friends.acceptLabel", { username })}
                busy={accepting(username)}
                onPress={() => accept.mutate(username)}
              />
              <RowAction
                icon="x"
                label={t("friends.decline", { username })}
                busy={removing(username) || accepting(username)}
                onPress={() => remove.mutate(username)}
              />
            </Person>
          ))}
        </Section>
      ) : null}
      {others.length > 0 ? (
        <Section title={t("friends.yours")}>
          {others.map((friend) => (
            <FriendRow key={friend.username} {...rowFor(friend)} />
          ))}
        </Section>
      ) : null}
      {asked.length > 0 ? (
        <Section title={t("friends.waiting")}>
          {asked.map((username) => (
            <Person key={username} username={username} note={t("friends.noAnswer")}>
              <RowAction
                icon="x"
                label={t("friends.takeBack", { username })}
                busy={removing(username)}
                onPress={() => remove.mutate(username)}
              />
            </Person>
          ))}
        </Section>
      ) : null}
    </View>
  );
}

export function FriendsView() {
  const { t } = useTranslation();
  const query = useFriends();
  const [adding, setAdding] = useState(false);
  return (
    <TabPage
      titled
      onRefresh={async () => {
        await query.refetch();
      }}
    >
      <QueryGate query={query}>
        {(data) => {
          const alone = hasNobody(data);
          return (
            <>
              <View className="gap-6">
                {alone ? <Text className={`text-ink-soft ${TYPE.body}`}>{t("friends.intro")}</Text> : null}
                {query.isError ? <ErrorText>{messageOf(query.error, t)}</ErrorText> : null}
                {alone && !adding ? (
                  <Button title={t("friends.add")} icon="user-plus" onPress={() => setAdding(true)} />
                ) : null}
                <View>
                  <TourStop stop="people">
                    <People data={data} />
                  </TourStop>
                  {adding ? <AddFriend onDone={() => setAdding(false)} /> : null}
                  {alone || adding ? null : <AddRow onPress={() => setAdding(true)} />}
                </View>
              </View>
              <BreakSharing sharing={data.sharing} />
            </>
          );
        }}
      </QueryGate>
    </TabPage>
  );
}
