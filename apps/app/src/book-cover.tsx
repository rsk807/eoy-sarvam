import { Image } from "expo-image";
import { Text, View } from "react-native";
import Svg, { Circle, Line, Rect, Text as SvgText } from "react-native-svg";

import { bookOf } from "@/mock/books";

import prideCover from "../assets/book-cover-pride.jpg";

const COLORS: Record<string, string> = { "oz-1": "bg-health", "alice-1": "bg-charisma" };

/** Cut to fit like a photo, so a wide space shows the middle of the cover. */
function MeditationsCover() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 280 420"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      accessible={false}
    >
      <Rect width="280" height="420" fill="#141D35" />
      <Rect
        x="16"
        y="16"
        width="248"
        height="388"
        rx="20"
        stroke="#E5C07B"
        strokeOpacity={0.75}
        strokeWidth="2"
      />
      <Circle cx="140" cy="112" r="34" stroke="#E5C07B" strokeOpacity={0.7} strokeWidth="2" />
      <SvgText
        x="140"
        y="206"
        textAnchor="middle"
        fill="#F3EFE6"
        fontFamily="Newsreader_400Regular"
        fontSize="30"
        letterSpacing="1"
      >
        MEDITATIONS
      </SvgText>
      <Line x1="90" y1="232" x2="190" y2="232" stroke="#E5C07B" strokeOpacity={0.65} strokeWidth="2" />
      <SvgText
        x="140"
        y="268"
        textAnchor="middle"
        fill="#E5C07B"
        fontFamily="Newsreader_400Regular"
        fontSize="14"
        letterSpacing="1"
      >
        MARCUS AURELIUS
      </SvgText>
    </Svg>
  );
}

type Book = { id: string; title: string; author: string };

function PlainCover({ id, title, author, small }: Book & { small: boolean }) {
  return (
    <View className={`h-full justify-between ${small ? "p-2" : "p-3.5"} ${COLORS[id] ?? "bg-ink"}`}>
      {small ? null : (
        <Text className="font-code-soft text-[10px] uppercase leading-4 tracking-[1px] text-white/70">
          {bookOf(id).genre}
        </Text>
      )}
      <View className="gap-1">
        <Text
          numberOfLines={4}
          className={`font-reader text-white ${small ? "text-[13px] leading-4" : "text-[16px] leading-5"}`}
        >
          {title}
        </Text>
        {small ? null : (
          <Text numberOfLines={1} className="font-body text-[11px] leading-4 text-white/70">
            {author}
          </Text>
        )}
      </View>
      <View className={`h-0.5 w-6 rounded-full ${id in COLORS ? "bg-white/60" : "bg-mind"}`} />
    </View>
  );
}

/** Fills the box around it. Books without their own artwork get a plain cover with their title. */
export function BookCover({ small = false, ...book }: Book & { small?: boolean }) {
  if (book.id === "pride-1") {
    return (
      <Image
        source={prideCover}
        contentFit="cover"
        style={{ width: "100%", height: "100%" }}
        accessible={false}
      />
    );
  }
  return book.id === "meditations-2" ? <MeditationsCover /> : <PlainCover {...book} small={small} />;
}
