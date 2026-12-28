"use no memo";
// The widget package calls these itself, outside React. So they use no hooks, and the React Compiler must skip them.

import type { TFunction } from "i18next";
import type { LucideIconData } from "lucide-react-native";
import { __iconData as bookOpen } from "lucide-react-native/icons/book-open";
import { __iconData as droplet } from "lucide-react-native/icons/droplet";
import { __iconData as dumbbell } from "lucide-react-native/icons/dumbbell";
import { __iconData as phone } from "lucide-react-native/icons/phone";
import { FlexWidget, ImageWidget, SvgWidget, TextWidget } from "react-native-android-widget";
import type { HexColor, WidgetInfo } from "react-native-android-widget";

import { numberText } from "@/i18n/format";
import { CURRENCIES } from "@/me";
import type { Currency } from "@/me";
import { streakAt } from "@/progress";
import type { Progress } from "@/progress";
import { dayInIndia } from "@/time";
import { WIDGET_COLORS } from "@/widget-colors";
import type { WidgetTheme } from "@/widget-colors";

import catHead from "../assets/cat-head.png";

const COIN_ICONS: Record<Currency, LucideIconData> = {
  mind: bookOpen,
  health: droplet,
  strength: dumbbell,
  charisma: phone,
};

/** Android draws the widget from text and not from React elements. */
const iconSvg = ({ node }: LucideIconData, color: HexColor) => {
  const shapes = node.map(([name, attributes]) => {
    const values = Object.entries(attributes).map(([key, value]) => `${key}="${String(value)}"`);
    return `<${name} ${values.join(" ")}/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shapes.join("")}</svg>`;
};

/** In dp. A widget of two columns is narrower than this, and one of a single row lower. */
const WIDE = 220;
const TALL = 100;
/** From here a second line and the note fit too. */
const ROOMY = 140;

const wordsOf = (streak: number, activeToday: boolean, t: TFunction) =>
  streak === 0
    ? { title: t("profile.startStreak"), note: t("profile.startStreakNote") }
    : {
        title: t("profile.daysInARow", { count: streak }),
        note: t(activeToday ? "profile.todayDone" : "profile.keepStreak"),
      };

function Coin({
  currency,
  amount,
  theme,
  scale,
}: {
  currency: Currency;
  amount: number;
  theme: WidgetTheme;
  scale: number;
}) {
  const colors = WIDGET_COLORS[theme];
  return (
    <FlexWidget
      style={{
        flex: 1,
        width: 0,
        height: 34,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        flexGap: 5,
        borderRadius: 12,
        backgroundColor: colors.card,
      }}
    >
      <SvgWidget svg={iconSvg(COIN_ICONS[currency], colors[currency])} style={{ width: 16, height: 16 }} />
      <TextWidget
        text={numberText(amount)}
        maxLines={1}
        allowFontScaling={false}
        style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14 * scale, color: colors.ink }}
      />
    </FlexWidget>
  );
}

export type WidgetCardProps = {
  /** Undefined while nobody is signed in. */
  progress: Progress | undefined;
  /** The moment it is drawn, in milliseconds. */
  at: number;
  theme: WidgetTheme;
  size: Pick<WidgetInfo, "width" | "height" | "screenInfo">;
  t: TFunction;
};

/** The streak in the colours of Profile, and the coins below it when there is room. */
export function WidgetCard({ progress, at, theme, size, t }: WidgetCardProps) {
  const colors = WIDGET_COLORS[theme];
  const wide = size.width >= WIDE;
  const tall = size.height >= TALL;
  const roomy = wide && size.height >= ROOMY;
  // The size of the widget is fixed, so very large text would not fit.
  const scale = Math.min(size.screenInfo.fontScale, 1.2);
  const streak = progress ? streakAt(progress, at) : 0;
  const { title, note } = wordsOf(streak, progress?.activeOn === dayInIndia(at), t);
  const ink = colors[streak > 0 ? "on-streak" : "ink"];
  const coins = progress && tall ? progress.coins : undefined;
  const rows = wide ? [CURRENCIES] : [CURRENCIES.slice(0, 2), CURRENCIES.slice(2)];
  const label = [
    streak > 0 ? t("common.streak", { count: streak }) : title,
    ...(coins ? CURRENCIES.map((name) => `${t(`coins.${name}`)}: ${coins[name]}`) : []),
  ].join(", ");

  const lit = streak > 0;
  const days = lit && (
    <TextWidget
      text={numberText(streak)}
      maxLines={1}
      allowFontScaling={false}
      style={{ fontFamily: "BricolageGrotesque_700Bold", fontSize: (wide ? 48 : 40) * scale, color: ink }}
    />
  );
  const words = (
    <TextWidget
      text={title}
      maxLines={lit && !roomy ? 1 : 2}
      truncate="END"
      allowFontScaling={false}
      style={{ fontFamily: "DMSans_600SemiBold", fontSize: (wide ? 15 : 13) * scale, color: ink }}
    />
  );
  // Beside the number of a narrow widget there is no room for words, so they go below it.
  const beside = (wide || !lit) && words;
  const below = !wide && lit && tall && words;
  const cat = wide && tall ? 68 : 44;

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={label}
      style={{
        width: "match_parent",
        height: "match_parent",
        flexDirection: "column",
        justifyContent: "center",
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 24,
        backgroundColor: streak > 0 ? colors.streak : colors.sand,
      }}
    >
      <FlexWidget
        style={{
          flex: 1,
          width: "match_parent",
          flexDirection: "row",
          alignItems: "center",
          flexGap: 10,
        }}
      >
        {days}
        <FlexWidget style={{ flex: 1, width: 0, flexDirection: "column", justifyContent: "center" }}>
          {beside}
          {beside && roomy && (
            <TextWidget
              text={note}
              maxLines={2}
              truncate="END"
              allowFontScaling={false}
              style={{ fontFamily: "DMSans_500Medium", fontSize: 13 * scale, color: ink }}
            />
          )}
        </FlexWidget>
        <ImageWidget image={catHead} imageWidth={cat} imageHeight={cat} />
      </FlexWidget>
      {below}
      {coins &&
        rows.map((row) => (
          <FlexWidget
            key={row[0]}
            style={{ width: "match_parent", flexDirection: "row", flexGap: 6, marginTop: 6 }}
          >
            {row.map((currency) => (
              <Coin key={currency} currency={currency} amount={coins[currency]} theme={theme} scale={scale} />
            ))}
          </FlexWidget>
        ))}
    </FlexWidget>
  );
}
