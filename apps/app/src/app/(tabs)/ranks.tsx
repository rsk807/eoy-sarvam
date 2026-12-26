import { useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { CoinPill } from "@/coins";
import { LogoTile, RAISED, TYPE } from "@/design";
import { messageOf } from "@/me";
import type { Currency } from "@/me";
import { QueryGate } from "@/me-gate";
import { useRanks } from "@/ranks";
import type { Board, Player, You } from "@/ranks";
import { SlidingPill, SlotLabel, useSlide } from "@/sliding-pill";
import { TabPage } from "@/tab-bar";
import { COINS, ErrorText, Icon } from "@/ui";

const TABULAR = { fontVariant: ["tabular-nums" as const] };

const BOARDS: Record<Board, { label: string; empty: string; unranked: string }> = {
  score: {
    label: "All-Time Score",
    empty: "Nobody has earned a point yet. Finish a task and first place is yours.",
    unranked: "Finish a task to get ranked",
  },
  streak: {
    label: "Streak",
    empty: "Nobody has a streak right now. Finish a task and first place is yours.",
    unranked: "Finish a task to start a streak",
  },
  week: {
    label: "This Week",
    empty: "Nobody has earned a point this week. Finish a task and first place is yours.",
    unranked: "Finish a task to join this week",
  },
};
const BOARD_ORDER: Array<Board> = ["score", "streak", "week"];

/** Below this width, or with text that is large for it, a row has no room for a name beside both pills. */
const ROOMY_WIDTH = 380;

/** The podium from left to right. */
const PLACES: Array<{ rank: number; currency: Currency; badge: string; step: string }> = [
  { rank: 2, currency: "mind", badge: "bg-mind", step: "py-2" },
  { rank: 1, currency: "strength", badge: "bg-ink", step: "py-4" },
  { rank: 3, currency: "health", badge: "bg-good", step: "py-1" },
];

const countText = (count: number, unit: string) =>
  `${count.toLocaleString("en")} ${unit}${count === 1 ? "" : "s"}`;

const scoreText = ({ points, streak }: Pick<Player, "points" | "streak">, board: Board) =>
  board === "streak" ? countText(streak, "day") : countText(points, "pt");

/** PA for priya_ai, and the first two characters of a name with one part. */
const initialsOf = (username: string) => {
  const [first = "", second = ""] = username.split("_").filter(Boolean);
  return (second ? first.slice(0, 1) + second.slice(0, 1) : username.slice(0, 2)).toUpperCase();
};

function BoardSwitch({ board, onChange }: { board: Board; onChange: (board: Board) => void }) {
  const position = useSlide(BOARD_ORDER.indexOf(board));
  return (
    <View accessibilityRole="tablist" className="flex-row gap-1 rounded-full border border-line bg-sand p-1">
      <SlidingPill position={position} slots={BOARD_ORDER.length} color="bg-ink" />
      {BOARD_ORDER.map((id, index) => (
        <Pressable
          key={id}
          accessibilityRole="tab"
          accessibilityState={{ selected: id === board }}
          hitSlop={4}
          onPress={() => onChange(id)}
          className="min-h-[40px] flex-1 items-center justify-center rounded-full px-1 py-1"
        >
          <SlotLabel position={position} slot={index} selectedColor="#FFFFFF">
            {BOARDS[id].label}
          </SlotLabel>
        </Pressable>
      ))}
    </View>
  );
}

function Flame({ streak, text = "text-ink" }: { streak: number; text?: string }) {
  return (
    <>
      <Icon name="flame" size={16} color="#D97706" />
      <Text className={`${text} ${TYPE.label}`} style={TABULAR}>
        {streak}
      </Text>
    </>
  );
}

function PodiumPlace({
  place: { rank, currency, badge, step },
  player,
  board,
}: {
  place: (typeof PLACES)[number];
  player: Player | undefined;
  board: Board;
}) {
  const { color, soft } = COINS[currency];
  const first = rank === 1;
  const size = first ? 64 : 52;
  const label = player
    ? `Place ${rank}, @${player.username}, ${scoreText(player, board)}, ${player.streak} day streak`
    : `Place ${rank} is open`;
  return (
    <View accessible accessibilityLabel={label} className="flex-1 items-center gap-1">
      {first ? <Icon name="award" size={24} color={color} /> : null}
      <View
        className={`mb-1 items-center justify-center rounded-full border-2 ${player ? soft : "border-dashed bg-canvas"}`}
        style={{ width: size, height: size, borderColor: player ? color : "#D6D2C7" }}
      >
        {player ? (
          <Text
            allowFontScaling={false}
            className={`text-ink ${first ? TYPE.headline : "font-headline text-[16px] leading-[22px]"}`}
          >
            {initialsOf(player.username)}
          </Text>
        ) : null}
        <View
          className={`absolute -bottom-1.5 -right-1.5 h-6 w-6 items-center justify-center rounded-full border-2 border-card ${player ? badge : "bg-line-deep"}`}
        >
          <Text allowFontScaling={false} className={`text-white ${TYPE.label}`}>
            {rank}
          </Text>
        </View>
      </View>
      <Text
        numberOfLines={1}
        className={`w-full text-center ${player ? "text-ink" : "text-ink-soft"} ${first ? TYPE.labelLarge : TYPE.label}`}
      >
        {player ? `@${player.username}` : "Open"}
      </Text>
      {player ? (
        <Text
          numberOfLines={1}
          className={`${first ? "text-ink" : "text-ink-soft"} ${TYPE.label}`}
          style={TABULAR}
        >
          {scoreText(player, board)}
        </Text>
      ) : null}
      <View
        className={`w-full flex-row items-center justify-center gap-1 rounded-t-2xl border ${step} ${player ? soft : "bg-canvas"}`}
        style={{ borderColor: player ? `${color}4D` : "#E5E2DA" }}
      >
        {player ? <Flame streak={player.streak} /> : <Text className={`text-ink-soft ${TYPE.label}`}>–</Text>}
      </View>
    </View>
  );
}

function PlayerRow({ player, board }: { player: Player; board: Board }) {
  const { rank, username, streak, strongest } = player;
  const { width, fontScale } = useWindowDimensions();
  const roomy = width / fontScale >= ROOMY_WIDTH;
  const coin = strongest ? COINS[strongest] : undefined;
  return (
    <View
      accessible
      accessibilityLabel={`Place ${rank}, @${username}, ${scoreText(player, board)}, ${coin ? `mostly ${coin.label}, ` : ""}${streak} day streak`}
      className={`flex-row items-center gap-2 px-3 py-3 ${RAISED}`}
    >
      <Text className={`min-w-6 text-ink-soft ${TYPE.labelLarge}`} style={TABULAR}>
        {rank}
      </Text>
      <View
        className={`h-10 w-10 items-center justify-center rounded-full border ${coin?.soft ?? "bg-sand"}`}
        style={{ borderColor: coin?.color ?? "#E5E2DA" }}
      >
        <Text allowFontScaling={false} className={`text-ink ${TYPE.label}`}>
          {initialsOf(username)}
        </Text>
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className={`text-ink ${TYPE.title}`}>
          @{username}
        </Text>
        <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`} style={TABULAR}>
          {scoreText(player, board)}
        </Text>
      </View>
      <View className={`gap-1 ${roomy ? "flex-row items-center" : "items-end"}`}>
        {strongest ? <CoinPill currency={strongest} /> : null}
        <View className="flex-row items-center gap-1 rounded-full bg-sand px-2 py-1">
          <Flame streak={streak} />
        </View>
      </View>
    </View>
  );
}

function YouBar({ you, board, unranked }: { you: You; board: Board; unranked: string }) {
  const status = you.rank === null ? unranked : scoreText(you, board);
  return (
    <View
      accessible
      accessibilityLabel={`You, @${you.username}, ${you.rank === null ? "" : `place ${you.rank}, `}${status}, ${you.streak} day streak`}
      className="flex-row items-center gap-2 rounded-[20px] bg-ink px-4 py-3"
      style={{ boxShadow: "0 4px 6px rgba(17, 19, 24, 0.1)" }}
    >
      {you.rank === null ? null : (
        <Text className={`text-white ${TYPE.labelLarge}`} style={TABULAR}>
          #{you.rank}
        </Text>
      )}
      <View className="h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-night-card">
        <Text allowFontScaling={false} className={`text-white ${TYPE.label}`}>
          {initialsOf(you.username)}
        </Text>
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className={`text-white ${TYPE.title}`}>
          You · @{you.username}
        </Text>
        <Text className={`text-line ${TYPE.note}`} style={TABULAR}>
          {status}
        </Text>
      </View>
      <View className="flex-row items-center gap-1 rounded-full border border-white/15 bg-night-card px-2 py-1">
        <Flame streak={you.streak} text="text-white" />
      </View>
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
      <View className="flex-row items-center gap-2">
        <LogoTile size={36} radius={16} />
        <Text accessibilityRole="header" className={`flex-1 text-ink ${TYPE.headline}`}>
          Global Focus Ranks
        </Text>
      </View>
      <BoardSwitch board={board} onChange={setBoard} />
      <QueryGate query={ranks}>
        {({ players }) => (
          <>
            {ranks.isError ? <ErrorText>{messageOf(ranks.error)}</ErrorText> : null}
            <View className={`px-3 pb-3 pt-4 ${RAISED}`}>
              <View className="flex-row items-end gap-2">
                {PLACES.map((place) => (
                  <PodiumPlace
                    key={place.rank}
                    place={place}
                    player={players[place.rank - 1]}
                    board={board}
                  />
                ))}
              </View>
            </View>
            {players.length === 0 ? (
              <Text className={`text-center text-ink-soft ${TYPE.body}`}>{empty}</Text>
            ) : null}
            {players.slice(PLACES.length).map((player) => (
              <PlayerRow key={player.username} player={player} board={board} />
            ))}
          </>
        )}
      </QueryGate>
    </TabPage>
  );
}
