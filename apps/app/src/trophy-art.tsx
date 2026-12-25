import Svg, { Circle, Path, Rect } from "react-native-svg";

/** The trophy from the design bundle, art-reward-trophy.svg. */
export function TrophyArt({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 240 240" fill="none">
      <Rect width="240" height="240" rx="36" fill="#141720" />
      <Circle cx="120" cy="118" r="76" stroke="#FBBF24" strokeWidth="1.5" strokeOpacity={0.22} />
      <Circle cx="120" cy="118" r="56" stroke="#6C8CFF" strokeWidth="1.5" strokeOpacity={0.28} />
      <Path d="M88 68H152L142 132C140 144 131 152 120 152C109 152 100 144 98 132L88 68Z" fill="#FBBF24" />
      <Path d="M120 68H152L142 132C140 144 131 152 120 152V68Z" fill="#D97706" />
      <Rect x="112" y="150" width="16" height="22" rx="3" fill="#F3F5F8" />
      <Rect x="88" y="172" width="64" height="14" rx="7" fill="#252A38" stroke="#FBBF24" strokeWidth="1.5" />
      <Circle cx="62" cy="72" r="4" fill="#2DD4BF" />
      <Circle cx="178" cy="84" r="5" fill="#6C8CFF" />
      <Circle cx="172" cy="154" r="3.5" fill="#A78BFA" />
    </Svg>
  );
}
