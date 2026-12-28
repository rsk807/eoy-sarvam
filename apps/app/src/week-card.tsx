import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { Image, Text, View } from "react-native";
import type { HostInstance, TextProps } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { useUniwind } from "uniwind";

import { useColor } from "@/colors";
import { LogoTile } from "@/design";
import { numberText, rangeText, weekdayLetter, weekdayText } from "@/i18n/format";
import { ENGLISH } from "@/languages";
import { useLanguage } from "@/settings";
import { DAY_MS, dayInIndia } from "@/time";
import { countTriesBetween, useTries } from "@/tries";
import { COINS, Icon } from "@/ui";
import { boundsOf, cardOf } from "@/week-numbers";
import type { Week } from "@/week-numbers";

import morning from "../assets/alpine-morning.jpg";
import twilight from "../assets/alpine-twilight.jpg";

const WIDTH = 360;
const COLUMN = WIDTH / 7;
/** Where the mountains stand in the drawing. */
const BASE = 477;
/** The highest mountain in the drawing. Its flag stays below three lines of text. */
const HIGHEST = 122;

export const SHAPES = ["story", "post"] as const;
/** A post is square, because Instagram's feed cuts everything else to a square at first. */
export type Shape = (typeof SHAPES)[number];

/** Where things are, from the top. The shared picture is three times as large. */
const LAYOUTS = {
  story: {
    height: 640,
    base: BASE,
    highest: HIGHEST,
    heading: 68,
    big: { top: 82, fontSize: 130, lineHeight: 142 },
    bigLong: { top: 100, fontSize: 84, lineHeight: 110 },
    text: { top: 218, fontSize: 28, lineHeight: 33 },
    textWide: { top: 218, fontSize: 21, lineHeight: 28 },
    flat: { top: 98, fontSize: 54, lineHeight: 57 },
    flatWide: { top: 98, fontSize: 38, lineHeight: 50 },
    orb: 104,
    flatOrb: 316,
    small: 514,
    logo: { top: 590, left: 28 },
  },
  post: {
    height: 360,
    base: 266,
    highest: 48,
    heading: 18,
    big: { top: 36, fontSize: 84, lineHeight: 92 },
    bigLong: { top: 40, fontSize: 64, lineHeight: 84 },
    text: { top: 128, fontSize: 22, lineHeight: 25 },
    textWide: { top: 122, fontSize: 16, lineHeight: 21 },
    flat: { top: 46, fontSize: 40, lineHeight: 44 },
    flatWide: { top: 44, fontSize: 28, lineHeight: 38 },
    orb: 58,
    flatOrb: 120,
    small: 292,
    logo: { top: 16, right: 28 },
  },
};

export const heightOf = (shape: Shape, width: number) => (width * LAYOUTS[shape].height) / WIDTH;
/** The highest one in a flat week. */
const HILL = 20;
const CYCLIST = 70;
/** People share the picture, so it has the new name already. APP_NAME changes with the next APK. */
const BRAND = "Dopify";

type Peak = { x: number; height: number };

const outlineOf = ({ x, height }: Peak) => {
  const half = 22 + height * 0.3;
  return `M${x - half} ${BASE}L${x} ${BASE - height}L${x + half} ${BASE}Z`;
};

/** The side away from the light. */
const shadeOf = ({ x, height }: Peak) => {
  const at = (part: number) => BASE - height * part;
  return `M${x} ${at(1)}L${x + 22 + height * 0.3} ${BASE}H${x + 4}L${x + height * 0.1} ${at(0.42)}L${x - height * 0.05} ${at(0.62)}Z`;
};

function Mountains({
  days,
  best,
  flat,
  color,
  shape,
}: Pick<Week, "days"> & { best?: number; flat: boolean; color: string; shape: Shape }) {
  const { height, base, highest: top } = LAYOUTS[shape];
  const ink = useColor("ink");
  const most = Math.max(1, ...days);
  const [lowest, highest] = flat ? [4, HILL] : [12, top];
  const peaks = days.map((coins, index) => ({
    x: COLUMN * (index + 0.5),
    height: lowest + (highest - lowest) * (coins / most),
  }));
  const flag = best === undefined ? undefined : peaks[best];
  return (
    <Svg
      width={WIDTH}
      height={height}
      viewBox={`0 ${BASE - base} ${WIDTH} ${height}`}
      style={{ position: "absolute" }}
    >
      {flat ? null : (
        <Path
          transform={`translate(0 ${BASE * (1 - top / HIGHEST)}) scale(1 ${top / HIGHEST})`}
          d={`M0 420L32 393L85 440L132 378L185 430L240 385L300 440L334 392L360 410V${BASE}H0Z`}
          fill={color}
          opacity={0.45}
        />
      )}
      {flag ? (
        <Path
          d={`M${flag.x} ${BASE - flag.height + 2}v-32l20 8l-20 8`}
          stroke={ink}
          strokeWidth={2.5}
          strokeLinejoin="round"
          fill={ink}
        />
      ) : null}
      {/* The low ones stand in front, or the high ones would hide them. The phone has no toSorted. */}
      {[...peaks]
        .sort((one, other) => other.height - one.height)
        .map((peak) => (
          <G key={peak.x}>
            <Path d={outlineOf(peak)} fill={color} />
            {flat ? null : <Path d={shadeOf(peak)} fill="#000000" opacity={0.2} />}
          </G>
        ))}
      <Rect y={BASE - 1} width={WIDTH} height={height - base + 1} fill={color} />
    </Svg>
  );
}

function Orb({ dark, top }: { dark: boolean; top: number }) {
  return (
    <Svg width={38} height={38} style={{ position: "absolute", right: 38, top }}>
      {dark ? (
        <Path d="M21 1A18 18 0 1 1 2 28A20 20 0 0 0 21 1Z" fill="#DFE6F5" />
      ) : (
        <Circle cx={19} cy={19} r={19} fill="#FFB74D" />
      )}
    </Svg>
  );
}

/** The picture is the same on every phone, so its text does not follow the phone's font size. */
function CardText(props: TextProps) {
  return <Text allowFontScaling={false} {...props} />;
}

type CardProps = {
  week: Week;
  /** Shown when they want their name on it. */
  username?: string;
  shape?: Shape;
  /** Only this view goes into the picture, so its corners are square. */
  ref?: Ref<HostInstance>;
  onLoad?: () => void;
};

function FullCard({ week, username, shape = "story", ref, onLoad }: CardProps) {
  const { t } = useTranslation();
  const language = useLanguage();
  const dark = useUniwind().theme === "dark";
  const tries = useTries((state) => state.tries);
  const { joke, minutes, streak, active, topCoin, best } = cardOf(
    week,
    countTriesBetween(tries, ...boundsOf(week)),
  );
  const flat = joke.kind === "flat";
  const color = useColor(COINS[topCoin ?? "mind"].color);
  const range = rangeText(week.from, week.to, language, t);
  const heading = username ? `@${username}, ${range}` : range;
  // The other languages need more room for the same words.
  const wide = language !== ENGLISH;
  const layout = LAYOUTS[shape];
  const size = { width: WIDTH, height: layout.height };
  const big = flat ? undefined : numberText(joke.value);
  const text = t(`week.${joke.kind}`);
  const small = [
    minutes > 0 && { value: `${numberText(minutes)} ${t("units.min")}`, label: t("week.earned") },
    streak > 0 && { value: t("week.days", { count: streak }), label: t("week.streak") },
    active > 0 && { value: t("week.days", { count: active }), label: t("week.active") },
    topCoin && { value: t(`coins.${topCoin}`), label: t("week.topCoin") },
  ].filter((entry) => typeof entry === "object" && entry !== null);
  const days = week.days.map((coins, index) => ({
    day: dayInIndia(boundsOf(week)[0] + index * DAY_MS),
    coins,
  }));
  const spoken = [
    heading,
    big ? `${big} ${text}` : text,
    ...small.map(({ value, label }) => `${value} ${label}`),
    `${t("week.coinsByDay")}: ${days.map(({ day, coins }) => `${weekdayText(day, language)} ${coins}`).join(", ")}`,
  ].join(". ");

  return (
    <View
      ref={ref}
      collapsable={false}
      accessible
      accessibilityRole="image"
      accessibilityLabel={spoken}
      className="bg-canvas"
      style={size}
    >
      <Image
        source={dark ? twilight : morning}
        // Otherwise the picture can catch it half faded in.
        fadeDuration={0}
        onLoad={onLoad}
        style={[size, { position: "absolute" }]}
      />
      <Orb dark={dark} top={flat ? layout.flatOrb : layout.orb} />
      <Mountains days={week.days} best={best} flat={flat} color={color} shape={shape} />
      {flat ? (
        <View
          className="absolute"
          // On the side without the flag. The wheels end a little above the edge of the icon.
          style={{ top: layout.base - CYCLIST + 4, left: best !== undefined && best > 2 ? 60 : 195 }}
        >
          <Icon name="person-cycling" size={CYCLIST} />
        </View>
      ) : null}

      <View className="absolute left-7" style={{ top: layout.heading, right: shape === "post" ? 120 : 28 }}>
        <CardText
          numberOfLines={1}
          adjustsFontSizeToFit
          className="font-strong text-[15px] leading-[22px] text-ink"
        >
          {heading}
        </CardText>
      </View>
      {big ? (
        <CardText
          numberOfLines={1}
          className="absolute left-6 font-headline tracking-[-4px] text-ink"
          style={big.length > 3 ? layout.bigLong : layout.big}
        >
          {big}
        </CardText>
      ) : null}
      <CardText
        numberOfLines={big ? 3 : 5}
        className="absolute inset-x-7 font-headline tracking-[-0.5px] text-ink"
        style={big ? (wide ? layout.textWide : layout.text) : wide ? layout.flatWide : layout.flat}
      >
        {text}
      </CardText>

      <View className="absolute inset-x-0 flex-row" style={{ top: layout.base + 6 }}>
        {days.map(({ day }) => (
          <CardText
            key={day}
            className="flex-1 text-center font-label text-[13px] leading-[18px] text-on-ink opacity-80"
          >
            {weekdayLetter(day, language)}
          </CardText>
        ))}
      </View>
      <View className="absolute inset-x-7 flex-row gap-6" style={{ top: layout.small }}>
        {small.map(({ value, label }) => (
          <View key={label} className="shrink">
            <CardText
              numberOfLines={1}
              adjustsFontSizeToFit
              className={`font-headline text-on-ink ${wide ? "text-[19px] leading-[32px]" : "text-[25px] leading-[32px]"}`}
            >
              {value}
            </CardText>
            <CardText
              numberOfLines={1}
              className="font-strong text-[13px] leading-[18px] text-on-ink opacity-80"
            >
              {label}
            </CardText>
          </View>
        ))}
      </View>
      <View className="absolute flex-row items-center gap-2" style={layout.logo}>
        <LogoTile size={26} radius={7} />
        <CardText
          className={`font-strong text-[15px] leading-5 ${shape === "post" ? "text-ink" : "text-on-ink"}`}
        >
          {BRAND}
        </CardText>
      </View>
    </View>
  );
}

/** Lays the card out at its full size, and then shrinks what is around it, so the picture is always sharp. */
export function WeekCard({ width, shape = "story", ...card }: CardProps & { width: number }) {
  const { height } = LAYOUTS[shape];
  return (
    <View className="overflow-hidden" style={{ width, height: heightOf(shape, width) }}>
      <View
        style={{ width: WIDTH, height, transformOrigin: "top left", transform: [{ scale: width / WIDTH }] }}
      >
        <FullCard shape={shape} {...card} />
      </View>
    </View>
  );
}

/** How wide the card can be in this space. */
export const widthIn = (space: { width: number; height: number }, shape: Shape) =>
  Math.min(space.width, (space.height * WIDTH) / LAYOUTS[shape].height);
