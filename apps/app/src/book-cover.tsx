import { Image } from "expo-image";
import { Text, View } from "react-native";
import Svg, { Circle, Line, Rect, Text as SvgText } from "react-native-svg";

import prideCover from "../assets/book-cover-pride.jpg";

const WIDTH = 56;
const HEIGHT = 84;
const SPINES = ["bg-mind", "bg-health", "bg-charisma", "bg-strength", "bg-ink"];

function MeditationsCover() {
  return (
    <Svg width={WIDTH} height={HEIGHT} viewBox="0 0 280 420" fill="none" accessible={false}>
      <Rect width="280" height="420" rx="30" fill="#141D35" />
      <Rect
        x="16"
        y="16"
        width="248"
        height="388"
        rx="20"
        stroke="#E5C07B"
        strokeOpacity={0.75}
        strokeWidth="4"
      />
      <Circle cx="140" cy="112" r="34" stroke="#E5C07B" strokeOpacity={0.7} strokeWidth="4" />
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
      <Line x1="90" y1="232" x2="190" y2="232" stroke="#E5C07B" strokeOpacity={0.65} strokeWidth="3" />
      <SvgText
        x="140"
        y="268"
        textAnchor="middle"
        fill="#E5C07B"
        fontFamily="Newsreader_400Regular"
        fontSize="18"
      >
        MARCUS AURELIUS
      </SvgText>
    </Svg>
  );
}

/** Books without their own artwork get a plain coloured cover with their first letter. */
export function BookCover({ id, title, index }: { id: string; title: string; index: number }) {
  if (id === "pride-1") {
    return (
      <Image
        source={prideCover}
        contentFit="cover"
        style={{ width: WIDTH, height: HEIGHT, borderRadius: 6 }}
        accessible={false}
      />
    );
  }
  if (id === "meditations-2") {
    return <MeditationsCover />;
  }
  return (
    <View
      className={`justify-between rounded-md p-2 ${SPINES[index % SPINES.length]}`}
      style={{ width: WIDTH, height: HEIGHT }}
    >
      <Text className="font-headline text-xl text-white">{title.replace(/^The /, "").slice(0, 1)}</Text>
      <View className="h-0.5 w-6 bg-white/60" />
    </View>
  );
}
