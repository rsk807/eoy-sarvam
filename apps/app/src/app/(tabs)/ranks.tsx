import { useState } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CoinPill } from "@/coins";
import { LogoTile, RAISED, TYPE } from "@/design";
import { FilterTabs } from "@/filter-tabs";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { OWN_RANK, RANKS } from "@/mock/ranks";
import { TAB_BAR_TOP, TabPage } from "@/tab-bar";
import { COINS, Icon } from "@/ui";

const FILTERS = [
  { id: "points", title: "All-Time Score" },
  { id: "streak", title: "Streak" },
  { id: "week", title: "This Week" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];
type Rank = (typeof RANKS)[number];

const TABULAR = { fontVariant: ["tabular-nums" as const] };

const scoreText = (score: Record<Filter, number>, filter: Filter) =>
  filter === "streak"
    ? `${score.streak} ${score.streak === 1 ? "day" : "days"}`
    : `${score[filter].toLocaleString("en-US")} pts`;

/** priya_ai becomes PA. */
const initials = (name: string) => {
  const [first = "", second = ""] = name.split("_");
  return ((first[0] ?? "") + (second[0] ?? first[1] ?? "")).toUpperCase();
};

function Flame({ days, className, text }: { days: number; className: string; text: string }) {
  return (
    <View
      accessible
      accessibilityLabel={`${days} day streak`}
      className={`flex-row items-center justify-center gap-1 ${className}`}
    >
      <Icon name="flame" size={16} color="#D97706" />
      <Text className={text} style={TABULAR}>
        {days}
      </Text>
    </View>
  );
}

const PLACES = [
  {
    place: 2,
    circle: "h-[52px] w-[52px] border-mind bg-mind-soft",
    badge: "bg-mind",
    step: "border-mind/30 bg-mind-soft py-2",
  },
  {
    place: 1,
    circle: "h-16 w-16 border-[#D97706] bg-strength-soft",
    badge: "bg-ink",
    step: "border-[#D97706]/40 bg-strength-soft py-3",
  },
  {
    place: 3,
    circle: "h-[52px] w-[52px] border-health bg-health-soft",
    badge: "bg-good",
    step: "border-health/30 bg-health-soft py-1",
  },
];

function Podium({ filter }: { filter: Filter }) {
  return (
    <View className={`flex-row items-end gap-2 px-3 pb-3 pt-4 ${RAISED}`}>
      {PLACES.map(({ place, circle, badge, step }) => {
        const rank = RANKS[place - 1];
        const first = place === 1;
        const label = first ? TYPE.labelLarge : TYPE.label;
        return rank ? (
          <View key={place} className="flex-1 items-center gap-1">
            {first ? <Icon name="medal" size={24} color="#D97706" /> : null}
            <View>
              <View className={`items-center justify-center rounded-full border-2 ${circle}`}>
                <Text
                  className={`font-headline text-ink ${first ? "text-[24px] leading-[30px]" : "text-[16px] leading-[22px]"}`}
                >
                  {initials(rank.name)}
                </Text>
              </View>
              <View
                className={`absolute -bottom-1 -right-1 h-6 w-6 items-center justify-center rounded-full border-2 border-card ${badge}`}
              >
                <Text className={`text-white ${TYPE.label}`}>{place}</Text>
              </View>
            </View>
            <Text numberOfLines={1} className={`text-ink ${label}`}>
              @{rank.name}
            </Text>
            <Text className={`${first ? "text-ink" : "text-ink-soft"} ${TYPE.label}`} style={TABULAR}>
              {scoreText(rank, filter)}
            </Text>
            <Flame
              days={rank.streak}
              className={`w-full rounded-t-2xl border ${step}`}
              text={`text-ink ${label}`}
            />
          </View>
        ) : null;
      })}
    </View>
  );
}

function RankRow({ place, rank, filter }: { place: number; rank: Rank; filter: Filter }) {
  return (
    <View className="flex-row items-center justify-between gap-2 rounded-2xl border-2 border-b-4 border-line bg-card p-3">
      <View className="flex-1 flex-row items-center gap-2">
        <Text className={`w-6 text-ink-soft ${TYPE.labelLarge}`}>{place}</Text>
        <View
          className={`h-10 w-10 items-center justify-center rounded-full border ${COINS[rank.best].soft}`}
          style={{ borderColor: COINS[rank.best].color }}
        >
          <Text className={`text-ink ${TYPE.label}`}>{initials(rank.name)}</Text>
        </View>
        <View className="flex-1">
          <Text numberOfLines={1} className={`text-ink ${TYPE.title}`}>
            @{rank.name}
          </Text>
          <Text className={`text-ink-soft ${TYPE.note}`} style={TABULAR}>
            {scoreText(rank, filter)}
          </Text>
        </View>
      </View>
      <View className="flex-row items-center gap-1">
        <CoinPill currency={rank.best} />
        <Flame
          days={rank.streak}
          className="rounded-full bg-sand px-2 py-1"
          text={`text-ink ${TYPE.label}`}
        />
      </View>
    </View>
  );
}

function OwnRow({ me, filter }: { me: Me; filter: Filter }) {
  const { bottom } = useSafeAreaInsets();
  // The numbers in the mock would be wrong for somebody who has not earned anything.
  const ranked = me.activeDays.length > 0;
  return (
    <View
      className="absolute inset-x-4 flex-row items-center justify-between gap-2 rounded-2xl bg-ink p-3"
      style={{ bottom: TAB_BAR_TOP + bottom, boxShadow: "0 4px 6px rgba(17, 19, 24, 0.1)" }}
    >
      <View className="flex-1 flex-row items-center gap-2">
        {ranked ? (
          <Text className={`text-white ${TYPE.labelLarge}`} style={TABULAR}>
            #{OWN_RANK.place}
          </Text>
        ) : null}
        <View className="h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-night-card">
          <Text className={`text-white ${TYPE.label}`}>{initials(me.username)}</Text>
        </View>
        <View className="flex-1">
          <Text numberOfLines={1} className={`text-white ${TYPE.title}`}>
            You · @{me.username}
          </Text>
          <Text className={`text-line ${TYPE.note}`} style={TABULAR}>
            {ranked ? scoreText({ ...OWN_RANK, streak: me.streak }, filter) : "Finish a task to get a rank"}
          </Text>
        </View>
      </View>
      <Flame
        days={me.streak}
        className="rounded-full border border-white/15 bg-night-card px-2 py-1"
        text={`text-white ${TYPE.labelLarge}`}
      />
    </View>
  );
}

export default function RanksScreen() {
  const [filter, setFilter] = useState<Filter>("points");
  return (
    <MeGate>
      {(me) => (
        <TabPage footerSpace={72} footer={<OwnRow me={me} filter={filter} />}>
          <View className="flex-row items-center gap-2">
            <LogoTile size={36} radius={16} />
            <Text accessibilityRole="header" className={`flex-1 text-ink ${TYPE.headline}`}>
              Global Focus Ranks
            </Text>
          </View>
          <FilterTabs
            tall
            label="Leaderboard timeframe"
            options={FILTERS}
            value={filter}
            onChange={setFilter}
          />
          <Podium filter={filter} />
          <View className="gap-2">
            {RANKS.slice(3).map((rank, index) => (
              <RankRow key={rank.name} place={index + 4} rank={rank} filter={filter} />
            ))}
          </View>
        </TabPage>
      )}
    </MeGate>
  );
}
