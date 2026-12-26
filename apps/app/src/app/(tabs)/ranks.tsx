import { useRouter } from "expo-router";
import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { useAnimatedStyle } from "react-native-reanimated";

import { RoundButton, TYPE } from "@/design";
import { useFriends } from "@/friends";
import { numberText } from "@/i18n/format";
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

const BOARD_ORDER: Array<Board> = ["score", "streak", "week"];

/** The podium from left to right, with third place stepping up first. */
const PLACES: Array<{ rank: number; currency: Currency; height: number; order: number }> = [
  { rank: 2, currency: "mind", height: 72, order: 1 },
  { rank: 1, currency: "strength", height: 104, order: 2 },
  { rank: 3, currency: "health", height: 56, order: 0 },
];

const scoreText = ({ points, streak }: Pick<Player, "points" | "streak">, board: Board, t: TFunction) =>
  board === "streak"
    ? t("ranks.days", { count: streak, amount: numberText(streak) })
    : t("ranks.points", { count: points, amount: numberText(points) });

const streakText = ({ streak }: Pick<Player, "streak">, t: TFunction) =>
  t("common.streak", { count: streak });

function PodiumPlace({
  place: { rank, currency, height, order },
  player,
  board,
}: {
  place: (typeof PLACES)[number];
  player: Player | undefined;
  board: Board;
}) {
  const { t } = useTranslation();
  const { soft, text } = COINS[currency];
  const risen = useGrow(1, { duration: 600, delay: order * 140 });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: `${(1 - risen.get()) * 100}%` }],
  }));
  const label = player
    ? [
        t("ranks.place", { rank }),
        `@${player.username}`,
        scoreText(player, board, t),
        streakText(player, t),
      ].join(", ")
    : t("ranks.placeOpen", { rank });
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
        {player ? `@${player.username}` : t("ranks.open")}
      </Text>
      <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`} style={TABULAR}>
        {player ? scoreText(player, board, t) : " "}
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
  const { t } = useTranslation();
  const { rank, username, streak, strongest } = player;
  const coin = strongest ? COINS[strongest] : undefined;
  return (
    <View
      accessible
      accessibilityLabel={[
        t("ranks.place", { rank }),
        `@${username}`,
        scoreText(player, board, t),
        ...(strongest ? [t("ranks.mostly", { coin: t(`coins.${strongest}`) })] : []),
        streakText(player, t),
      ].join(", ")}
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
          {`@${username}`}
        </Text>
        <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`} style={TABULAR}>
          {scoreText(player, board, t)}
        </Text>
      </View>
      <Flame streak={streak} />
    </View>
  );
}

function YouBar({ you, board }: { you: You; board: Board }) {
  const { t } = useTranslation();
  const status = you.rank === null ? t(`ranks.${board}Unranked`) : scoreText(you, board, t);
  return (
    <View
      accessible
      accessibilityLabel={[
        t("ranks.you"),
        `@${you.username}`,
        ...(you.rank === null ? [] : [t("ranks.place", { rank: you.rank })]),
        status,
        streakText(you, t),
      ].join(", ")}
      className="min-h-[60px] flex-row items-center gap-4 rounded-[20px] bg-ink px-4 py-2"
    >
      {you.rank === null ? null : (
        <Text className="font-code text-[15px] leading-5 text-on-ink" style={TABULAR}>
          {`#${you.rank}`}
        </Text>
      )}
      <View className="flex-1">
        <Text numberOfLines={1} className="font-strong text-[15px] leading-[22px] text-on-ink">
          {t("ranks.you")}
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
  const { t } = useTranslation();
  const router = useRouter();
  const { data } = useFriends();
  const waiting = data?.requests.length ?? 0;
  return (
    <View>
      <RoundButton
        icon="users"
        label={waiting > 0 ? t("friends.withRequests", { count: waiting }) : t("friends.title")}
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
  const { t } = useTranslation();
  const [board, setBoard] = useState<Board>("score");
  const ranks = useRanks(board);
  const options = BOARD_ORDER.map((id) => ({ id, label: t(`ranks.${id}`) }));
  const you = ranks.data?.you;
  return (
    <TabPage
      onRefresh={async () => {
        await ranks.refetch();
      }}
      footer={you ? <YouBar you={you} board={board} /> : null}
    >
      <View className="flex-row items-center justify-between">
        <Text accessibilityRole="header" className={`shrink text-ink ${TYPE.headlineLarge}`}>
          {t("ranks.title")}
        </Text>
        <FriendsButton />
      </View>
      <Segmented options={options} value={board} onChange={setBoard} />
      <QueryGate query={ranks}>
        {({ players }) => (
          <>
            {ranks.isError ? <ErrorText>{messageOf(ranks.error, t)}</ErrorText> : null}
            <View key={board} className="flex-row items-end gap-2 pt-2">
              {PLACES.map((place) => (
                <PodiumPlace key={place.rank} place={place} player={players[place.rank - 1]} board={board} />
              ))}
            </View>
            {players.length === 0 ? (
              <Text className={`text-center text-ink-soft ${TYPE.body}`}>{t(`ranks.${board}Empty`)}</Text>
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
