import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { GitHubLogo } from "@/about/brand-logos";
import { TEAM_MEMBERS, openExternalUrl } from "@/about/data";
import type { TeamCatVariant, TeamMember } from "@/about/data";
import { CARD, TYPE } from "@/design";
import { Icon } from "@/ui";

const INK = "#141923";
const BLUSH = "#F2798D";
const FILL = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;

/** Shared plump upright cat head & ears silhouette in a balanced 200x200 frame. */
const CAT_EARS_AND_HEAD =
  "M40 94C35 66 39 40 50 36C61 32 76 52 84 64C94 61 106 61 116 64C124 52 139 32 150 36C161 40 165 66 160 94C167 106 170 118 168 131C165 159 138 176 100 176C62 176 35 159 32 131C30 118 33 106 40 94Z";
const INNER_EAR_LEFT = "M49 48C56 47 67 60 72 72C60 76 52 84 48 93C44 77 44 52 49 48Z";
const INNER_EAR_RIGHT = "M151 48C144 47 133 60 128 72C140 76 148 84 152 93C156 77 156 52 151 48Z";

function Whiskers({ stroke = INK }: { stroke?: string }) {
  return (
    <G stroke={stroke} strokeWidth={3.2} strokeLinecap="round" opacity={0.85}>
      <Path d="M22 122L44 125" />
      <Path d="M24 136L45 134" />
      <Path d="M178 122L156 125" />
      <Path d="M176 136L155 134" />
    </G>
  );
}

/** Shared rounded cat shoulders so every avatar reads as a polished portrait inside its circular frame. */
const CAT_SHOULDERS = "M50 164Q100 178 150 164L162 204H38Z";

/** Yashraj: toasted caramel-latte swagger "Stud" cat with pompadour quiff, gold earring/chain, arched brow & dazzling tooth glint. */
function StudCat({ booped }: { booped: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 200 200" accessible={false}>
      <Defs>
        <LinearGradient id="studPomp" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#46334D" />
          <Stop offset="0.55" stopColor="#241B29" />
          <Stop offset="1" stopColor="#141019" />
        </LinearGradient>
        <LinearGradient id="studGold" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FDE047" />
          <Stop offset="1" stopColor="#EAB308" />
        </LinearGradient>
      </Defs>

      {/* Grounded shoulders & sleek dark leather-jacket vibe collar. */}
      <Path d={CAT_SHOULDERS} fill="#252A38" />
      <Path d="M74 168L100 189L126 168L116 204H84Z" fill="#E3B176" />

      {/* Warm caramel-latte fur head (zero Dopify white+green logo colors). */}
      <Path d={CAT_EARS_AND_HEAD} fill="#F5CFA0" />
      <Path
        d="M40 144C54 166 76 175 100 175C124 175 146 166 160 144C144 158 123 164 100 164C77 164 56 158 40 144Z"
        fill="#E3B176"
      />
      <Path d={INNER_EAR_LEFT} fill="#EE867A" />
      <Path d={INNER_EAR_RIGHT} fill="#EE867A" />

      {/* Tiny shiny gold hoop earring on his left ear. */}
      <Circle cx={37} cy={76} r={5} fill="none" stroke="url(#studGold)" strokeWidth={3.2} />
      <Circle cx={35.5} cy={74} r={1.6} fill="#FFFBEB" />

      {/* Warm mocha cheek stripes. */}
      <G stroke="#C98A4B" strokeWidth={4.2} strokeLinecap="round" opacity={0.75}>
        <Path d="M42 108L54 111" />
        <Path d="M158 108L146 111" />
      </G>

      {/* Glorious Johnny-Bravo / Elvis swooped pompadour hairdo sitting cleanly between his ears. */}
      <G translateY={booped ? -3 : 0}>
        <Path
          d="M68 69C63 40 78 18 104 17C126 16 140 28 136 45C133 58 119 64 103 66C89 67 79 71 73 76C70 74 69 72 68 69Z"
          fill="url(#studPomp)"
        />
        <Path
          d="M84 33C97 26 116 26 126 35"
          fill="none"
          stroke="#7E648B"
          strokeWidth={4.4}
          strokeLinecap="round"
        />
      </G>

      {/* Suave eyes: cockily arched eyebrow on left + smooth half-lidded gaze (big cheeky wink on boop!). */}
      <Path d="M62 92Q76 81 90 90" fill="none" stroke={INK} strokeWidth={4.4} strokeLinecap="round" />
      <Path d="M111 94Q126 90 139 96" fill="none" stroke={INK} strokeWidth={4.4} strokeLinecap="round" />

      {/* Left eye: suave half-lidded gaze with crisp upper lash line. */}
      <Ellipse cx={76} cy={111} rx={11.5} ry={12} fill={INK} />
      <Circle cx={80} cy={109} r={3.8} fill="#FFFFFF" />
      <Rect x={62} y={96} width={28} height={10} rx={3} fill="#F5CFA0" />
      <Path d="M64 106Q76 103 88 106" fill="none" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />

      {/* Right eye: confident half-lidded gaze, turns into cheeky wink on boop. */}
      {booped ? (
        <Path d="M113 111Q125 101 137 111" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      ) : (
        <G>
          <Ellipse cx={125} cy={111} rx={11.5} ry={12} fill={INK} />
          <Circle cx={129} cy={109} r={3.8} fill="#FFFFFF" />
          <Rect x={111} y={96} width={28} height={11} rx={3} fill="#F5CFA0" />
          <Path
            d="M113 107Q125 104 137 107"
            fill="none"
            stroke={INK}
            strokeWidth={3.4}
            strokeLinecap="round"
          />
        </G>
      )}

      {/* Rosy blush (warms up on boop). */}
      <Ellipse cx={58} cy={128} rx={11} ry={6.5} fill={BLUSH} opacity={booped ? 0.65 : 0.25} />
      <Ellipse cx={142} cy={128} rx={11} ry={6.5} fill={BLUSH} opacity={booped ? 0.65 : 0.25} />

      {/* Cute dark nose + crisp confident cartoon stud grin with gleaming white smile & bold golden star glint. */}
      <Path d="M94 123C94 119 106 119 106 123C106 126 102 129 100 129C98 129 94 126 94 123Z" fill={INK} />
      <Path
        d="M82 135C93 141 111 140 122 132C119 144 108 150 96 148C88 147 83 142 82 135Z"
        fill="#FFFFFF"
        stroke={INK}
        strokeWidth={3.4}
        strokeLinejoin="round"
      />
      <Path d="M84 139Q102 145 120 137" fill="none" stroke="#E5E7EB" strokeWidth={1.6} />
      {/* Bold high-contrast 4-point cartoon sparkle star sitting cleanly off the corner of his grin. */}
      <G>
        <Path
          d={
            booped
              ? "M135 122L140 133L151 138L140 143L135 154L130 143L119 138L130 133Z"
              : "M134 126L137.5 134L145.5 137.5L137.5 141L134 149L130.5 141L122.5 137.5L130.5 134Z"
          }
          fill="#FACC15"
          stroke="#B45309"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <Circle cx={134.5} cy={137.5} r={booped ? 3.2 : 2.2} fill="#FFFFFF" />
      </G>

      {/* Flashy gold chain & star medallion resting on his chest. */}
      <Path
        d="M68 170Q100 188 132 170"
        fill="none"
        stroke="url(#studGold)"
        strokeWidth={5.2}
        strokeLinecap="round"
      />
      <Circle cx={100} cy={180} r={7} fill="url(#studGold)" stroke="#B45309" strokeWidth={1.6} />

      <Whiskers />

      {booped ? (
        <G>
          <Path
            d="M164 40L169 51L180 56L169 61L164 72L159 61L148 56L159 51Z"
            fill="#FACC15"
            stroke="#B45309"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <Circle cx={164} cy={56} r={2.8} fill="#FFFFFF" />
          <Path
            d="M36 58C26 50 24 42 29 37C33 34 36 37 36 41C36 37 39 34 43 37C48 42 46 50 36 58Z"
            fill={BLUSH}
            stroke="#BE185D"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        </G>
      ) : null}
    </Svg>
  );
}

/** Sushant: sleek silver-blue tabby "Sunglasses" cat with chunky retro shades that physically slide down on boop! */
function ShadesCat({ booped, slide }: { booped: boolean; slide: number }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 200 200" accessible={false}>
      <Defs>
        <LinearGradient id="shadesLens" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#1E3A5F" />
          <Stop offset="0.55" stopColor="#111827" />
          <Stop offset="1" stopColor="#0B1120" />
        </LinearGradient>
      </Defs>

      {/* Grounded shoulders & bright coral neck bandana. */}
      <Path d={CAT_SHOULDERS} fill="#A5BBD9" />
      <Path d="M58 166Q100 182 142 166L122 194Q100 200 78 194Z" fill="#F97316" />

      {/* Cool silver-blue Russian-Blue fur head. */}
      <Path d={CAT_EARS_AND_HEAD} fill="#C8D7EC" />
      <Path
        d="M40 144C54 166 76 175 100 175C124 175 146 166 160 144C144 158 123 164 100 164C77 164 56 158 40 144Z"
        fill="#A5BBD9"
      />
      <Path d={INNER_EAR_LEFT} fill="#EC8BA0" />
      <Path d={INNER_EAR_RIGHT} fill="#EC8BA0" />

      {/* Cool little spiky fur tuft & slate tabby forehead stripes. */}
      <Path d="M90 64L98 46L104 61L113 50L111 65Z" fill="#C8D7EC" />
      <G stroke="#7F9BC1" strokeWidth={4.5} strokeLinecap="round" opacity={0.8}>
        <Path d="M87 68L89 80" />
        <Path d="M100 66V81" />
        <Path d="M113 68L111 80" />
      </G>

      {/* Caught-off-guard raised brows + wide sparkling eyes revealed when shades drop on boop! */}
      {booped ? (
        <G fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round">
          <Path d="M62 84Q74 77 86 84" />
          <Path d="M114 84Q126 77 138 84" />
        </G>
      ) : null}
      <G>
        <Circle cx={74} cy={102} r={11.5} fill={INK} />
        <Circle cx={78} cy={98} r={4.2} fill="#FFFFFF" />
        <Circle cx={71} cy={106} r={2} fill="#FFFFFF" />
        <Circle cx={126} cy={102} r={11.5} fill={INK} />
        <Circle cx={130} cy={98} r={4.2} fill="#FFFFFF" />
        <Circle cx={123} cy={106} r={2} fill="#FFFFFF" />
      </G>

      {/* Blush pops when caught peeking over his shades! */}
      <Ellipse cx={54} cy={132} rx={11} ry={6.5} fill={BLUSH} opacity={booped ? 0.65 : 0.16} />
      <Ellipse cx={146} cy={132} rx={11} ry={6.5} fill={BLUSH} opacity={booped ? 0.65 : 0.16} />

      {/* Nose & cool smirk with crisp outlined cat fang (turns to tiny surprised "o" on boop). */}
      <Path d="M94 125C94 121 106 121 106 125C106 128 102 131 100 131C98 131 94 128 94 125Z" fill={INK} />
      {booped ? (
        <Ellipse cx={100} cy={152} rx={6.5} ry={7.8} fill={INK} />
      ) : (
        <G>
          <Path
            d="M107 142L116 139L112 151Z"
            fill="#FFFFFF"
            stroke={INK}
            strokeWidth={2.8}
            strokeLinejoin="round"
          />
          <Path
            d="M82 140Q100 149 119 138"
            fill="none"
            stroke={INK}
            strokeWidth={4.4}
            strokeLinecap="round"
          />
        </G>
      )}

      {/* Chunky retro Wayfarer shades (slide cleanly down his nose when booped!). */}
      <G translateY={slide}>
        <Path d="M36 99L50 101M150 101L164 99" stroke={INK} strokeWidth={5.5} strokeLinecap="round" />
        <Path
          d="M46 96C46 91 52 88 73 88C91 88 94 92 94 98L91 116C89 124 81 127 71 127C57 127 49 123 47 114Z"
          fill="url(#shadesLens)"
          stroke={INK}
          strokeWidth={5}
          strokeLinejoin="round"
        />
        <Path
          d="M106 98C106 92 109 88 127 88C148 88 154 91 154 96L153 114C151 123 143 127 129 127C119 127 111 124 109 116Z"
          fill="url(#shadesLens)"
          stroke={INK}
          strokeWidth={5}
          strokeLinejoin="round"
        />
        <Path d="M93 99Q100 94 107 99" fill="none" stroke={INK} strokeWidth={5.5} strokeLinecap="round" />
        {/* Crisp comic diagonal glare lines across both lenses. */}
        <Path
          d="M57 119L75 95M69 120L82 103M117 119L135 95M129 120L142 103"
          stroke="#7DD3FC"
          strokeWidth={4}
          strokeLinecap="round"
          opacity={0.75}
        />
      </G>

      <Whiskers />

      {booped ? (
        <G>
          <Path
            d="M166 40L171 51L182 56L171 61L166 72L161 61L150 56L161 51Z"
            fill="#38BDF8"
            stroke="#0369A1"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <Circle cx={166} cy={56} r={2.6} fill="#FFFFFF" />
          <Path
            d="M35 38L39 46L47 50L39 54L35 62L31 54L23 50L31 46Z"
            fill="#FACC15"
            stroke="#B45309"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        </G>
      ) : null}
    </Svg>
  );
}

/** Dhiraj: ginger-cream calico "Propeller-Beanie Blep" cat with colorful beanie & silly sideways tongue! */
function PropellerCat({ booped }: { booped: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 200 200" accessible={false}>
      {/* Grounded cozy playful hoodie collar. */}
      <Path d={CAT_SHOULDERS} fill="#6D28D9" />
      <Path d="M74 170Q100 186 126 170L116 204H84Z" fill="#14B8A6" />

      {/* Creamy calico fur head + cute cinnamon-ginger calico patch over left ear & forehead. */}
      <Path d={CAT_EARS_AND_HEAD} fill="#FBE3B5" />
      <Path
        d="M40 94C35 66 39 40 50 36C61 32 76 52 84 64C88 86 78 106 56 112C45 114 38 105 40 94Z"
        fill="#EA8C4B"
      />
      <Path
        d="M40 144C54 166 76 175 100 175C124 175 146 166 160 144C144 158 123 164 100 164C77 164 56 158 40 144Z"
        fill="#EBD09B"
      />
      <Path d={INNER_EAR_LEFT} fill="#F493A4" />
      <Path d={INNER_EAR_RIGHT} fill="#F493A4" />

      {/* Colorful striped propeller beanie perched right between his ears! */}
      <G>
        <Path d="M68 72C70 46 84 36 100 36C116 36 130 46 132 72Z" fill="#3B82F6" />
        <Path d="M84 71C86 48 92 36 100 36C108 36 114 48 116 71Z" fill="#FACC15" />
        <Path d="M112 71C114 49 109 38 100 36C115 36 128 46 132 72Z" fill="#EF4444" />
        <Rect x={64} y={67} width={72} height={9} rx={4.5} fill="#1D4ED8" />
        {/* Stem + spinning propeller blade + gold button. */}
        <Rect x={97.5} y={24} width={5} height={13} rx={2.5} fill="#F59E0B" />
        {booped ? (
          <G>
            {/* Fast spinning blur disc + motion swooshes when booped! */}
            <Ellipse cx={100} cy={25} rx={36} ry={5.5} fill="#14B8A6" opacity={0.45} />
            <Ellipse cx={100} cy={25} rx={24} ry={4} fill="#2DD4BF" />
            <Path
              d="M56 18Q68 12 80 16M120 16Q132 12 144 18"
              fill="none"
              stroke="#A78BFA"
              strokeWidth={3.2}
              strokeLinecap="round"
            />
          </G>
        ) : (
          <G>
            <Ellipse cx={82} cy={25} rx={17} ry={5} fill="#14B8A6" />
            <Ellipse cx={118} cy={25} rx={17} ry={5} fill="#2DD4BF" />
          </G>
        )}
        <Circle cx={100} cy={25} r={5} fill="#F59E0B" />
      </G>

      {/* Big joyful goofy eyes (scrunch into happy laughing arcs on boop!). */}
      {booped ? (
        <G fill="none" stroke={INK} strokeWidth={5.2} strokeLinecap="round">
          <Path d="M62 115Q74 99 86 115" />
          <Path d="M114 115Q126 99 138 115" />
        </G>
      ) : (
        <G>
          <Circle cx={74} cy={112} r={13} fill={INK} />
          <Circle cx={78.5} cy={107} r={4.6} fill="#FFFFFF" />
          <Circle cx={70} cy={116} r={2.2} fill="#FFFFFF" />
          <Circle cx={126} cy={112} r={13} fill={INK} />
          <Circle cx={121.5} cy={107} r={4.6} fill="#FFFFFF" />
          <Circle cx={130} cy={116} r={2.2} fill="#FFFFFF" />
        </G>
      )}

      {/* Chubby rosy cheeks. */}
      <Ellipse cx={54} cy={130} rx={12} ry={7} fill={BLUSH} opacity={booped ? 0.68 : 0.4} />
      <Ellipse cx={146} cy={130} rx={12} ry={7} fill={BLUSH} opacity={booped ? 0.68 : 0.4} />

      {/* Cute pink nose + crisp centered U-shaped blep tongue tucked cleanly under the :3 mouth. */}
      <Path d="M94 125C94 121 106 121 106 125C106 128 102 131 100 131C98 131 94 128 94 125Z" fill={BLUSH} />
      <Path d="M100 131V137" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />
      <Path
        d={
          booped
            ? "M90 139H110V152C110 159 105.5 163 100 163C94.5 163 90 159 90 152Z"
            : "M92 139H108V149C108 155 104.5 159 100 159C95.5 159 92 155 92 149Z"
        }
        fill="#F4728A"
        stroke={INK}
        strokeWidth={3.2}
        strokeLinejoin="round"
      />
      <Path
        d={booped ? "M100 141V154" : "M100 141V151"}
        stroke="#D95D74"
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <Ellipse cx={96} cy={148} rx={1.8} ry={3} fill="#FBCFE8" opacity={0.85} />
      {/* Upper :3 lip arches sit cleanly on top of the tucked tongue base. */}
      <Path
        d="M82 138C85 145 95 145 100 137C105 145 115 145 118 138"
        fill="none"
        stroke={INK}
        strokeWidth={4.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <Whiskers />

      {booped ? (
        <G>
          <Path
            d="M165 38L170 49L181 54L170 59L165 70L160 59L149 54L160 49Z"
            fill="#FACC15"
            stroke="#B45309"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <Circle cx={165} cy={54} r={2.6} fill="#FFFFFF" />
          <Path
            d="M34 44L38 52L46 56L38 60L34 68L30 60L22 56L30 52Z"
            fill="#2DD4BF"
            stroke="#0F766E"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Circle cx={162} cy={82} r={4.8} fill="#F472B6" stroke="#BE185D" strokeWidth={1.4} />
        </G>
      ) : null}
    </Svg>
  );
}

/** Unique, funny cat portrait for each maker — completely distinct from the Dopify logo palette. */
export function TeamCatAvatar({
  variant,
  soft,
  size = 44,
  booped = false,
}: {
  variant: TeamCatVariant;
  soft: string;
  size?: number;
  booped?: boolean;
}) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className={`items-center justify-center overflow-hidden border border-line/60 ${soft}`}
    >
      <View style={FILL}>
        {variant === "stud" ? <StudCat booped={booped} /> : null}
        {variant === "shades" ? <ShadesCat booped={booped} slide={booped ? 16 : 0} /> : null}
        {variant === "propeller" ? <PropellerCat booped={booped} /> : null}
      </View>
    </View>
  );
}

/** Interactive full-size modal when tapping any maker's cat avatar: boop to trigger their gag, switch cats, or open GitHub. */
export function CatAvatarModal({
  member,
  onSelect,
  onClose,
}: {
  member: TeamMember | null;
  onSelect: (next: TeamMember) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const [boopedHandle, setBoopedHandle] = useState<string | null>(null);
  const bounce = useSharedValue(1);
  const wiggle = useSharedValue(0);

  const avatarMotionStyle = useAnimatedStyle(() => {
    "worklet";
    return {
      transform: [{ scale: bounce.get() }, { rotate: `${wiggle.get()}deg` }],
    };
  });

  if (!member) {
    return null;
  }

  const booped = boopedHandle === member.handle;

  const handleBoop = () => {
    setBoopedHandle((prev) => (prev === member.handle ? null : member.handle));
    if (reducedMotion) {
      return;
    }
    bounce.set(
      withSequence(
        withTiming(1.08, { duration: 100, easing: Easing.out(Easing.quad) }),
        withSpring(1, { duration: 360, dampingRatio: 0.65 }),
      ),
    );
    wiggle.set(
      withSequence(
        withTiming(-6, { duration: 70 }),
        withTiming(6, { duration: 85 }),
        withSpring(0, { duration: 320, dampingRatio: 0.72 }),
      ),
    );
  };

  const handleSwitch = (next: TeamMember) => {
    setBoopedHandle(null);
    if (!reducedMotion) {
      bounce.set(
        withSequence(
          withTiming(0.93, { duration: 75 }),
          withSpring(1, { duration: 320, dampingRatio: 0.78 }),
        ),
      );
    }
    onSelect(next);
  };

  const handleClose = () => {
    setBoopedHandle(null);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={handleClose}>
      <View className="flex-1 items-center justify-center bg-scrim px-6">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.close")}
          onPress={handleClose}
          style={FILL}
        />

        <View className={`w-full max-w-[332px] items-center gap-4 p-5 ${CARD}`}>
          <View className="w-full flex-row items-center justify-between">
            <View className="w-12" />
            <Text className={`text-ink-soft ${TYPE.label}`}>{t("about.tapToPlay")}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.close")}
              onPress={handleClose}
              className="h-12 w-12 items-center justify-center rounded-full active:opacity-70"
            >
              <Icon name="x" size={20} color="ink-soft" />
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("about.openAvatar", { name: member.name })}
            onPress={handleBoop}
            className="items-center justify-center"
          >
            <Animated.View style={avatarMotionStyle}>
              <TeamCatAvatar variant={member.variant} soft={member.soft} size={204} booped={booped} />
            </Animated.View>
          </Pressable>

          <View className="items-center gap-0.5">
            <Text className={`text-ink ${TYPE.headline}`}>{member.name}</Text>
            <Text className={`text-ink-soft ${TYPE.note}`}>{member.handle}</Text>
          </View>

          <View className="flex-row items-center gap-3">
            {TEAM_MEMBERS.map((item) => {
              const active = item.handle === member.handle;
              return (
                <Pressable
                  key={item.handle}
                  accessibilityRole="button"
                  accessibilityLabel={t("about.openAvatar", { name: item.name })}
                  onPress={() => handleSwitch(item)}
                  className={`h-12 w-12 items-center justify-center rounded-full border-2 ${
                    active ? "border-ink" : "border-transparent opacity-60"
                  }`}
                >
                  <TeamCatAvatar variant={item.variant} soft={item.soft} size={38} />
                </Pressable>
              );
            })}
          </View>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t("about.viewGithub")}
            onPress={() => void openExternalUrl(`https://github.com/${member.handle.slice(1)}`)}
            className="min-h-[48px] w-full flex-row items-center justify-center gap-2 rounded-2xl border border-line bg-canvas px-4 py-3 active:opacity-70"
          >
            <GitHubLogo />
            <Text className={`text-ink ${TYPE.title}`}>{t("about.viewGithub")}</Text>
            <Icon name="arrow-up-right" size={16} color="ink-soft" />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
