import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { useAnimatedStyle } from "react-native-reanimated";

import { RoundButton, TYPE } from "@/design";
import { useFriends } from "@/friends";
import { messageOf } from "@/me";
import type { Currency } from "@/me";
import { QueryGate } from "@/me-gate";
import { MotionView, useGrow } from "@/motion";
import { Flame, TABULAR, initialsOf } from "@/player";
import { useRanks } from "@/ranks";
import type { Board, Player, You } from "@/ranks";
import { Segmented } from "@/segmented";
import { TabPage } from "@/tab-bar";
import { COINS, ErrorText } from "@/ui";

const BOARDS: Record<Board, { label: string; empty: string; unranked: string }> = {
  score: {
    label: "All time",
    empty: "Nobody has earned a point yet. Finish a task and first place is yours.",
    unranked: "Finish a task to get ranked",
  },
  streak: {
    label: "Streak",
    empty: "Nobody has a streak right now. Finish a task and first place is yours.",
    unranked: "Finish a task to start a streak",
  },
  week: {
    label: "This week",
    empty: "Nobody has earned a point this week. Finish a task and first place is yours.",
    unranked: "Finish a task to join this week",
  },
};
const BOARD_ORDER: Array<Board> = ["score", "streak", "week"];
const BOARD_OPTIONS = BOARD_ORDER.map((id) => ({ id, label: BOARDS[id].label }));

/** The podium from left to right, with third place stepping up first. */
const PLACES: Array<{ rank: number; currency: Currency; height: number; order: number }> = [
  { rank: 2, currency: "mind", height: 72, order: 1 },
  { rank: 1, currency: "strength", height: 104, order: 2 },
  { rank: 3, currency: "health", height: 56, order: 0 },
];

const countText = (count: number, unit: string) =>
  `${count.toLocaleString("en")} ${unit}${count === 1 ? "" : "s"}`;

const scoreText = ({ points, streak }: Pick<Player, "points" | "streak">, board: Board) =>
  board === "streak" ? countText(streak, "day") : countText(points, "pt");

function PodiumPlace({
  place: { rank, currency, height, order },
  player,
  board,
}: {
  place: (typeof PLACES)[number];
  player: Player | undefined;
  board: Board;
}) {
  const { soft, text } = COINS[currency];
  const risen = useGrow(1, { duration: 600, delay: order * 140 });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: `${(1 - risen.get()) * 100}%` }],
  }));
  const label = player
    ? `Place ${rank}, @${player.username}, ${scoreText(player, board)}, ${player.streak} day streak`
    : `Place ${rank} is open`;
  return (
    <View accessible accessibilityLabel={label} className="flex-1 items-center">
      <View
        className={`h-[52px] w-[52px] items-center justify-center rounded-full ${player ? soft : "border border-dashed border-line-deep"}`}
      >
        {player ? (
          <Text allowFontScaling={false} className={`font-headline text-[16px] leading-5 ${text}`}>
            {initialsOf(player.username)}
          </Text>
        ) : null}
      </View>
      <Text
        numberOfLines={1}
        className={`mt-2 w-full text-center font-strong text-[14px] leading-5 ${player ? "text-ink" : "text-ink-soft"}`}
      >
        {player ? `@${player.username}` : "Open"}
      </Text>
      <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`} style={TABULAR}>
        {player ? scoreText(player, board) : " "}
      </Text>
      <View className="mt-2 w-full overflow-hidden" style={{ height }}>
        <MotionView
          style={style}
          className={`flex-1 items-center gap-1 rounded-t-2xl pt-2 ${player ? soft : "bg-sand"}`}
        >
          <Text
            maxFontSizeMultiplier={1.2}
            className={`font-headline text-[22px] leading-6 ${player ? text : "text-ink-soft"}`}
          >
            {rank}
          </Text>
          {player ? <Flame streak={player.streak} /> : null}
        </MotionView>
      </View>
    </View>
  );
}

function PlayerRow({ player, board }: { player: Player; board: Board }) {
  const { rank, username, streak, strongest } = player;
  const coin = strongest ? COINS[strongest] : undefined;
  return (
    <View
      accessible
      accessibilityLabel={`Place ${rank}, @${username}, ${scoreText(player, board)}, ${coin ? `mostly ${coin.label}, ` : ""}${streak} day streak`}
      className="min-h-[60px] flex-row items-center gap-3 border-t border-line py-2"
    >
      <Text className={`min-w-6 text-ink-soft ${TYPE.code}`} style={TABULAR}>
        {rank}
      </Text>
      <View className={`h-10 w-10 items-center justify-center rounded-full ${coin?.soft ?? "bg-sand"}`}>
        <Text
          allowFontScaling={false}
          className={`font-headline text-[13px] leading-4 ${coin?.text ?? "text-ink"}`}
        >
          {initialsOf(username)}
        </Text>
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className="font-strong text-[15px] leading-[22px] text-ink">
          @{username}
        </Text>
        <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`} style={TABULAR}>
          {scoreText(player, board)}
        </Text>
      </View>
      <Flame streak={streak} />
    </View>
  );
}

function YouBar({ you, board, unranked }: { you: You; board: Board; unranked: string }) {
  const status = you.rank === null ? unranked : scoreText(you, board);
  return (
    <View
      accessible
      accessibilityLabel={`You, @${you.username}, ${you.rank === null ? "" : `place ${you.rank}, `}${status}, ${you.streak} day streak`}
      className="min-h-[60px] flex-row items-center gap-4 rounded-[20px] bg-ink px-4 py-2"
    >
      {you.rank === null ? null : (
        <Text className="font-code text-[15px] leading-5 text-on-ink" style={TABULAR}>
          #{you.rank}
        </Text>
      )}
      <View className="flex-1">
        <Text numberOfLines={1} className="font-strong text-[15px] leading-[22px] text-on-ink">
          You
        </Text>
        <Text className={`text-on-ink ${TYPE.note}`} style={TABULAR}>
          {status}
        </Text>
      </View>
      <Flame streak={you.streak} color="on-ink" />
    </View>
  );
}

/** Opens Friends. The dot means that somebody is waiting for an answer. */
function FriendsButton() {
  const router = useRouter();
  const { data } = useFriends();
  const waiting = data?.requests.length ?? 0;
  return (
    <View>
      <RoundButton
        icon="users"
        label={waiting > 0 ? `Friends, ${waiting} ${waiting === 1 ? "request" : "requests"}` : "Friends"}
        onPress={() => router.navigate("/friends")}
      />
      {waiting > 0 ? (
        <View
          pointerEvents="none"
          className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-canvas bg-bad"
        />
      ) : null}
    </View>
  );
}

export default function RanksScreen() {
  const [board, setBoard] = useState<Board>("score");
  const ranks = useRanks(board);
  const { empty, unranked } = BOARDS[board];
  const you = ranks.data?.you;
  return (
    <TabPage
      onRefresh={async () => {
        await ranks.refetch();
      }}
      footer={you ? <YouBar you={you} board={board} unranked={unranked} /> : null}
    >
      <View className="flex-row items-center justify-between">
        <Text accessibilityRole="header" className={`shrink text-ink ${TYPE.headlineLarge}`}>
          Focus ranks
        </Text>
        <FriendsButton />
      </View>
      <Segmented options={BOARD_OPTIONS} value={board} onChange={setBoard} />
      <QueryGate query={ranks}>
        {({ players }) => (
          <>
            {ranks.isError ? <ErrorText>{messageOf(ranks.error)}</ErrorText> : null}
            <View key={board} className="flex-row items-end gap-2 pt-2">
              {PLACES.map((place) => (
                <PodiumPlace key={place.rank} place={place} player={players[place.rank - 1]} board={board} />
              ))}
            </View>
            {players.length === 0 ? (
              <Text className={`text-center text-ink-soft ${TYPE.body}`}>{empty}</Text>
            ) : null}
            <View>
              {players.slice(PLACES.length).map((player) => (
                <PlayerRow key={player.username} player={player} board={board} />
              ))}
            </View>
          </>
        )}
      </QueryGate>
    </TabPage>
  );
}
