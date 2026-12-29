import { Fragment } from "react";
import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { Image, Text, View } from "react-native";
import type { HostInstance, TextProps } from "react-native";
import Svg, { Defs, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";
import { useUniwind } from "uniwind";

import { useColor } from "@/colors";
import { LogoTile } from "@/design";
import { numberText, rangeText, weekdayLetter, weekdayText } from "@/i18n/format";
import { ENGLISH } from "@/languages";
import { APP_NAME, useLanguage } from "@/settings";
import { DAY_MS, dayInIndia } from "@/time";
import { countTriesBetween, useTries } from "@/tries";
import { COINS, Icon } from "@/ui";
import { LAYOUTS, artOf } from "@/week-art";
import type { Shape } from "@/week-art";
import { designOf } from "@/week-designs";
import { boundsOf, cardOf } from "@/week-numbers";
import type { Week } from "@/week-numbers";
import { WIDTH } from "@/week-paths";
import type { Mark } from "@/week-paths";

import morning from "../assets/alpine-morning.jpg";
import twilight from "../assets/alpine-twilight.jpg";

export const heightOf = (shape: Shape, width: number) => (width * LAYOUTS[shape].height) / WIDTH;
const CYCLIST = 70;
/** The small numbers at the bottom. */
const VALUE: Record<Shape, { normal: string; wide: string }> = {
  story: { normal: "text-[25px] leading-[32px]", wide: "text-[19px] leading-[32px]" },
  post: { normal: "text-[21px] leading-[26px]", wide: "text-[17px] leading-[26px]" },
};

/** All of it is paths, so it is as sharp in the shared picture as on the phone, and there is nothing to load. */
function Drawing({ marks, height }: { marks: Array<Mark>; height: number }) {
  return (
    <Svg width={WIDTH} height={height} viewBox={`0 0 ${WIDTH} ${height}`} style={{ position: "absolute" }}>
      {marks.map(({ d, fill = "none", ...look }, index) => {
        const id = `fade${index}`;
        if (typeof fill === "string") {
          return <Path key={id} d={d} fill={fill} strokeLinejoin="round" strokeLinecap="round" {...look} />;
        }
        const stops = fill.stops.map(([at, color, opacity = 1]) => (
          <Stop key={at} offset={at} stopColor={color} stopOpacity={opacity} />
        ));
        return (
          <Fragment key={id}>
            <Defs>
              {fill.kind === "down" ? (
                <LinearGradient
                  id={id}
                  gradientUnits="userSpaceOnUse"
                  x1={0}
                  y1={fill.from}
                  x2={0}
                  y2={fill.to}
                >
                  {stops}
                </LinearGradient>
              ) : (
                <RadialGradient
                  id={id}
                  gradientUnits="userSpaceOnUse"
                  cx={fill.x}
                  cy={fill.y}
                  r={fill.radius}
                >
                  {stops}
                </RadialGradient>
              )}
            </Defs>
            <Path d={d} fill={`url(#${id})`} {...look} />
          </Fragment>
        );
      })}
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
  /** Only comes for the design with a photo. */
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
  const accent = useColor(COINS[topCoin ?? "mind"].color);
  const ink = useColor("ink");
  const design = designOf(week.userId, week.from);
  const { sky, land } = artOf(design, { days: week.days, best, flat }, shape, dark, { accent, ink });
  // The ground of the drawn ones is dark in both themes.
  const onGround = design.photo ? "text-on-ink" : "text-night-text";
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
      {design.photo ? (
        <Image
          source={dark ? twilight : morning}
          // Otherwise the picture can catch it half faded in.
          fadeDuration={0}
          onLoad={onLoad}
          style={[size, { position: "absolute" }]}
        />
      ) : null}
      <Drawing marks={[...sky, ...land]} height={layout.height} />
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
            className={`flex-1 text-center font-label text-[13px] leading-[18px] opacity-80 ${onGround}`}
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
              className={`font-headline ${onGround} ${VALUE[shape][wide ? "wide" : "normal"]}`}
            >
              {value}
            </CardText>
            <CardText
              numberOfLines={1}
              className={`font-strong opacity-80 ${onGround} ${shape === "post" ? "text-[12px] leading-4" : "text-[13px] leading-[18px]"}`}
            >
              {label}
            </CardText>
          </View>
        ))}
      </View>
      <View className="absolute flex-row items-center gap-2" style={layout.logo}>
        <LogoTile size={26} radius={7} />
        <CardText className={`font-strong text-[15px] leading-5 ${shape === "post" ? "text-ink" : onGround}`}>
          {APP_NAME}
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
