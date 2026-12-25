import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

/** The drawing on the welcome screen: a laptop at work beside a book, a mug and a lamp. */
export function WorkspaceArt() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 220" fill="none">
      <Defs>
        <LinearGradient id="desk" x1="0" y1="0" x2="360" y2="220" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#141824" />
          <Stop offset="1" stopColor="#0B0D13" />
        </LinearGradient>
        <RadialGradient id="glow" cx="74%" cy="32%" r="48%">
          <Stop offset="0" stopColor="#FBBF24" stopOpacity={0.34} />
          <Stop offset="0.6" stopColor="#6C8CFF" stopOpacity={0.1} />
          <Stop offset="1" stopColor="#0B0D13" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="360" height="220" rx="20" fill="url(#desk)" />
      <Rect width="360" height="220" rx="20" fill="url(#glow)" />
      <Rect x="24" y="164" width="312" height="10" rx="5" fill="#232836" />
      <Rect x="52" y="88" width="114" height="72" rx="8" fill="#1C202B" stroke="#6C8CFF" strokeWidth="1.5" />
      <Rect x="62" y="98" width="54" height="6" rx="3" fill="#6C8CFF" />
      <Rect x="62" y="110" width="78" height="5" rx="2.5" fill="#98A2B3" opacity={0.6} />
      <Rect x="62" y="121" width="64" height="5" rx="2.5" fill="#2DD4BF" opacity={0.8} />
      <Rect x="62" y="132" width="44" height="5" rx="2.5" fill="#98A2B3" opacity={0.45} />
      <Path d="M40 160H178L170 165H48L40 160Z" fill="#334155" />
      <Path d="M200 156C200 150 218 148 232 152V162C218 158 200 160 200 164V156Z" fill="#F3F5F8" />
      <Path d="M264 156C264 150 246 148 232 152V162C246 158 264 160 264 164V156Z" fill="#E2E8F0" />
      <Rect x="284" y="136" width="24" height="28" rx="6" fill="#2DD4BF" />
      <Path
        d="M308 142H313C316 142 318 144 318 147V151C318 154 316 156 313 156H308"
        stroke="#2DD4BF"
        strokeWidth="2.5"
      />
      <Path d="M250 164V72C250 56 262 46 276 46H294" stroke="#98A2B3" strokeWidth="3" strokeLinecap="round" />
      <Path d="M282 46H312L304 62H290L282 46Z" fill="#FBBF24" />
    </Svg>
  );
}
