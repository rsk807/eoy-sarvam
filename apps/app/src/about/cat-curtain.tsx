import { useIsFocused } from "expo-router";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  ReduceMotion,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import type { GreetingKey, RestingEyes } from "@/about/data";
import { CURTAIN_TRAVEL, DOCKED_TOP, REST_CURTAIN_TOP, aweLevelAtScroll } from "@/about/motion";
import { useColor } from "@/colors";
import { SpeechBubble } from "@/speech-bubble";

// Dopify mascot drawing palette (matches src/cat.tsx in both light and dark themes).
const FUR = "#F7F7F9";
const HEAD_FUR = "#FAFAFC";
const FUR_SHADE = "#E2E4E9";
const FUR_STROKE = "#C6CBD4";
const DARK = "#0E141B";
const PINK = "#F2798D";
const PAW_GREEN = "#58C211";
const STAR_GOLD = "#FBBF24";

// Unified SVG coordinate space for Kitty's head, scarf, shoulders, and sparkle aura.
const VIEW = { x: 100, y: 120, width: 740, height: 740 };
const STAGE_SIZE = 168;
const UNIT = STAGE_SIZE / VIEW.width;
/** SVG y-coordinate where Kitty's scarf/forearms tuck cleanly behind the curtain rim. */
const RIM_SVG_Y = 775;
const RIM_IN_STAGE = Math.round((RIM_SVG_Y - VIEW.y) * UNIT);
const STAGE_TOP = REST_CURTAIN_TOP - RIM_IN_STAGE;
const DOCK_SCALE = 0.68;

const FILL = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;
const SPRING_SOFT = { duration: 420, dampingRatio: 0.68 };
const LOOP = { reduceMotion: ReduceMotion.System };

const around = (x: number, y: number) => ({
  transformOrigin: [(x - VIEW.x) * UNIT, (y - VIEW.y) * UNIT, 0] as [number, number, number],
});

function CatLayer({ children }: { children: ReactNode }) {
  return (
    <Svg style={FILL} viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`} accessible={false}>
      {children}
    </Svg>
  );
}

// Dopify cat base shapes (identical curves to src/cat.tsx for strict mascot fidelity).
const HEAD_SILHOUETTE =
  "M225 294C270 294 335 324 390 367C415 356 440 350 468 349C500 285 560 220 612 220C650 220 690 345 685 457C706 480 717 504 717 530C717 580 685 625 643 656C545 700 440 722 337 710C275 699 226 650 226 592Q226 575 231 560C197 510 181 450 181 395C182 340 193 294 225 294Z";
const EAR_LEFT =
  "M238 338C265 338 305 363 334 395C295 422 263 468 245 516C227 487 215 445 215 402C215 365 222 338 238 338Z";
const EAR_RIGHT = "M611 268.5C632 268 662 352 659 428C627 394 590 368 543 353.5C560 308 592 270 611 268.5Z";

const LEFT_EYE_REST = (
  <>
    <Path
      d="M352 576C336 562 327 543 327 524C328 490 350 468 378 468C412 468 440 505 440 541C440 565 428 579 411 579C390 579 372 552 372 525C372 500 384 486 398 484C392 481 387 480 382 480C356 480 339 505 339 532C339 550 344 565 352 576Z"
      fill={DARK}
    />
    <Ellipse cx={407.5} cy={504.5} rx={10.8} ry={13} fill="#FFFFFF" />
  </>
);

const RIGHT_EYE_REST = (
  <>
    <Path
      d="M633 520C637 512 639 504 639 495C636 460 610 424 580 424C558 424 544 444 544 470C544 505 566 539 588 539C602 539 611 526 611 506C610 476 590 443 562 443C567 438 573 436 581 436C607 437 634 475 633 520Z"
      fill={DARK}
    />
    <Ellipse cx={562.7} cy={466} rx={9.8} ry={13} fill="#FFFFFF" />
  </>
);

const SHUT_STROKE = { fill: "none", stroke: DARK, strokeWidth: 19, strokeLinecap: "round" } as const;
const LEFT_SHUT = <Path d="M334 552C344 502 414 488 440 532" {...SHUT_STROKE} />;
const RIGHT_SHUT = <Path d="M546 498C552 446 616 434 640 478" {...SHUT_STROKE} />;

const NOSE = (
  <Path
    d="M488 524C488 516 503 513 514 513C522 513 524 518 522 523C520 529 516 534 509 536C498 535 488 530 488 524Z"
    fill={DARK}
  />
);

const REST_MOUTH = (
  <>
    <Path
      d="M512 535L513 543C524 552 535 554 545 551C549 549 551 546 553 543C555 540 559 542 558 547C558 550 555 552 553.5 553C554 570 552 588 548 602L480 600C473 588 469 578 466 569C462 567 459 565 459 561C460 558 463 557 467 560C476 565 486 565 495 561C502 557 507 551 509 544L507 536Z"
      fill={DARK}
    />
    <Path
      d="M480 600C490 584 500 579.5 512 579.5C527 580 541 590 548 602C542 620 533 628 518 628C503 627 489 614 480 600Z"
      fill={PINK}
    />
  </>
);

const TORSO_AND_ARMS = (
  <>
    <Defs>
      <LinearGradient id="curtainScarf" gradientUnits="userSpaceOnUse" x1={330} y1={715} x2={570} y2={860}>
        <Stop offset="0" stopColor="#6EDA1A" />
        <Stop offset="0.5" stopColor="#5AC611" />
        <Stop offset="1" stopColor="#50BB0C" />
      </LinearGradient>
      <LinearGradient id="curtainKnot" gradientUnits="userSpaceOnUse" x1={210} y1={705} x2={315} y2={755}>
        <Stop offset="0" stopColor="#74DC20" />
        <Stop offset="1" stopColor="#53BF10" />
      </LinearGradient>
      <LinearGradient id="curtainFold" gradientUnits="userSpaceOnUse" x1={260} y1={728} x2={328} y2={728}>
        <Stop offset="0" stopColor="#4DB811" />
        <Stop offset="1" stopColor="#2D980B" />
      </LinearGradient>
    </Defs>
    {/* Left & right forearms reaching forward from Kitty's shoulders to her gripping paws on the curtain rim. */}
    <Path
      d="M286 735C268 766 266 806 276 855H366C364 812 362 772 354 736Z"
      fill={FUR}
      stroke={FUR_STROKE}
      strokeWidth={7}
      strokeLinejoin="round"
    />
    <Path
      d="M578 712C572 756 574 804 576 855H664C674 804 668 752 646 704Z"
      fill={FUR}
      stroke={FUR_STROKE}
      strokeWidth={7}
      strokeLinejoin="round"
    />
    {/* Upper chest & iconic green knotted Dopify scarf tucked neatly behind the curtain edge. */}
    <Path d="M300 698L340 708L326 722Z" fill="#1C5E12" />
    <Path
      d="M326 717C305 700 280 692 253 692C225 692 206 702 206 719C206 745 242 780 289 779L332 738Z"
      fill="url(#curtainKnot)"
    />
    <Path
      d="M260 728C275 723 294 724 313 727C314 720 317 715 321 713L334 718V738L316 750L313 742C295 740 275 735 260 728Z"
      fill="url(#curtainFold)"
    />
    <Path d="M329 737C300 765 282 808 272 855H658C652 806 644 756 636 700L560 725Z" fill={FUR} />
    <Path
      d="M337 710C440 722 545 700 643 656C652 658 656 667 655 678C647 746 610 812 574 850H392C368 812 344 770 332 742C323 731 325 716 337 710Z"
      fill="url(#curtainScarf)"
    />
    <Path
      d="M490 723L538 716C566 715 584 738 584 763C584 785 570 802 550 807L497 819.5Q493.5 820 492.5 816L490 797C490 782 500 776 514 764L533 785C550 782 560 775 560 760C559 747 548 739 535 740L492 745.5Q488 746 487.5 742L486.5 728Q486.5 724 490 723Z"
      fill="#FFFFFF"
    />
    <Path
      d="M517 748.5L548 761.5Q552 764 549 767L520 796.5Q517.5 798.5 517 795L513.5 752Q513.5 747.5 517 748.5Z"
      fill="#74DB1D"
    />
  </>
);

const HEAD_BASE = (
  <>
    <Defs>
      <LinearGradient id="curtainEarL" gradientUnits="userSpaceOnUse" x1={215} y1={420} x2={330} y2={395}>
        <Stop offset="0" stopColor="#66CC18" />
        <Stop offset="1" stopColor="#38A008" />
      </LinearGradient>
      <LinearGradient id="curtainEarR" gradientUnits="userSpaceOnUse" x1={545} y1={350} x2={640} y2={320}>
        <Stop offset="0" stopColor="#40AB0B" />
        <Stop offset="1" stopColor="#64CB16" />
      </LinearGradient>
    </Defs>
    <Path d={HEAD_SILHOUETTE} fill={HEAD_FUR} />
    <Path d={EAR_LEFT} fill="url(#curtainEarL)" />
    <Path d={EAR_RIGHT} fill="url(#curtainEarR)" />
    <G fill={DARK}>
      <Path d="M646 531C658 521 678 512 698 511.5C706 512 706 521 699 521.5C682 521 666 526 652 535C647 537 643 534 646 531Z" />
      <Path d="M648 553C665 550 682 552 695 559C701 562 698 570 692 568C679 562 664 560 648 560.5C643 560 643 554 648 553Z" />
      <Path d="M341 590C315 586 288 589 264 600C257 604 262 612 268 609C290 600 314 598 341 598C347 598 347 591 341 590Z" />
      <Path d="M352 614C328 618 304 629 287 646C282 652 289 658 295 653C312 638 331 628 354 621C359 619 358 614 352 614Z" />
    </G>
    {NOSE}
  </>
);

/** Greeting bubble that smoothly glides up and disappears before Kitty rises into the docked curtain zone. */
export function GreetingBubble({
  greetingKey,
  scrollY,
}: {
  greetingKey: GreetingKey;
  scrollY: SharedValue<number>;
}) {
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();

  const style = useAnimatedStyle(() => {
    "worklet";
    const y = Math.max(0, scrollY.get());
    if (reducedMotion) {
      return { opacity: y > 24 ? 0 : 1 };
    }
    const progress = interpolate(y, [0, 56], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: 1 - progress,
      transform: [{ translateY: -progress * 18 }, { scale: 1 - progress * 0.05 }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", top: 42, left: 20, right: 20, zIndex: 15 }, style]}
      className="min-h-[84px] justify-end"
    >
      <SpeechBubble tail="50%">{t(greetingKey)}</SpeechBubble>
    </Animated.View>
  );
}

/**
 * Kitty anchored cleanly to the curtain rim: rises and docks with the curtain, sways gently with her
 * curtain-pulling paws, and progressively scales her "aww" expression across every About section
 * (How it works -> small aww, Our promise -> bigger aww, Sarvam AI -> starry aww, Built by -> adoring aww,
 * Know more / Footer -> peak radiant celebration aww).
 */
export function CurtainCatStage({
  restingEyes,
  restingTilt,
  hops,
  scrollY,
  mountRoll,
  pullDir,
  pullEnergy,
  sectionStops,
  onPet,
}: {
  restingEyes: RestingEyes;
  restingTilt: number;
  hops: number;
  scrollY: SharedValue<number>;
  mountRoll: SharedValue<number>;
  pullDir: SharedValue<number>;
  pullEnergy: SharedValue<number>;
  sectionStops: SharedValue<ReadonlyArray<number>>;
  onPet: () => void;
}) {
  const { t } = useTranslation();
  const focused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const moving = focused && !reducedMotion;

  const breath = useSharedValue(1);
  const blink = useSharedValue(1);
  const hopLift = useSharedValue(0);
  const tapTilt = useSharedValue(restingTilt);

  useEffect(() => {
    if (!moving) {
      breath.set(1);
      blink.set(1);
      return;
    }
    breath.set(
      withRepeat(
        withTiming(1.016, { duration: 1700, easing: Easing.inOut(Easing.quad) }),
        -1,
        true,
        undefined,
        LOOP.reduceMotion,
      ),
    );
    blink.set(
      withRepeat(
        withSequence(withDelay(4100, withTiming(0.08, { duration: 75 })), withTiming(1, { duration: 115 })),
        -1,
        false,
        undefined,
        LOOP.reduceMotion,
      ),
    );
    return () => {
      cancelAnimation(breath);
      cancelAnimation(blink);
    };
  }, [breath, blink, moving]);

  useEffect(() => {
    tapTilt.set(withSpring(restingTilt, SPRING_SOFT));
  }, [tapTilt, restingTilt]);

  useEffect(() => {
    if (hops > 0 && !reducedMotion) {
      hopLift.set(withSequence(withTiming(-9, { duration: 130 }), withSpring(0, SPRING_SOFT)));
    }
  }, [hopLift, hops, reducedMotion]);

  // Outer stage anchored right on the curtain rim so Kitty never drifts away from her gripping paws.
  const stageStyle = useAnimatedStyle(() => {
    "worklet";
    const y = Math.max(0, scrollY.get());
    const clamped = Math.min(y, CURTAIN_TRAVEL);
    const dock = interpolate(clamped, [40, CURTAIN_TRAVEL], [0, 1], Extrapolation.CLAMP);
    const scale = interpolate(dock, [0, 1], [1, DOCK_SCALE], Extrapolation.CLAMP);
    const rollOffset = reducedMotion ? 0 : -mountRoll.get() * 40;

    return {
      transform: [{ translateY: -clamped + rollOffset }, { scale }],
    };
  });

  // Head subtle sway when pulling the curtain + progressive excitement lift across the 5 sections.
  const headMotionStyle = useAnimatedStyle(() => {
    "worklet";
    const y = Math.max(0, scrollY.get());
    const awe = aweLevelAtScroll(y, sectionStops.get());

    const sectionTilt = interpolate(
      awe,
      [0, 1, 2, 3, 4, 5],
      [tapTilt.get(), 3, -3.5, 4, -3.5, 0],
      Extrapolation.CLAMP,
    );
    const excitementScale = interpolate(awe, [0, 1, 3, 5], [1, 1.01, 1.045, 1.08], Extrapolation.CLAMP);

    if (reducedMotion) {
      return {
        transform: [{ scale: excitementScale }],
      };
    }

    const energy = pullEnergy.get();
    const dir = pullDir.get();
    const pullUp = energy * Math.max(0, dir);
    const rollDown = energy * Math.max(0, -dir);
    const stroke = Math.sin(y / 32);

    const swayRotate = pullUp * stroke * 3.2 - rollDown * 2.5;
    const pullBob = -pullUp * Math.abs(stroke) * 2.8 + rollDown * 2.5;
    const aweLift = interpolate(awe, [0, 5], [0, -3.5], Extrapolation.CLAMP);

    return {
      transform: [
        { translateY: hopLift.get() + pullBob + aweLift },
        { rotate: `${sectionTilt + swayRotate}deg` },
        { scaleX: excitementScale },
        { scaleY: excitementScale * breath.get() },
      ],
    };
  });

  const blinkStyle = useAnimatedStyle(() => {
    "worklet";
    return { transform: [{ scaleY: blink.get() }] };
  });

  // Crossfade cleanly from resting greeting face -> progressive scaling "aww" face.
  const restFaceStyle = useAnimatedStyle(() => {
    "worklet";
    const awe = aweLevelAtScroll(Math.max(0, scrollY.get()), sectionStops.get());
    return { opacity: interpolate(awe, [0.15, 0.55], [1, 0], Extrapolation.CLAMP) };
  });

  const aweFaceOpacityStyle = useAnimatedStyle(() => {
    "worklet";
    const awe = aweLevelAtScroll(Math.max(0, scrollY.get()), sectionStops.get());
    return { opacity: interpolate(awe, [0.15, 0.55], [0, 1], Extrapolation.CLAMP) };
  });

  // Eyes grow brighter & wider at every section milestone (levels 1 -> 5).
  const aweEyeScaleStyle = useAnimatedStyle(() => {
    "worklet";
    const awe = aweLevelAtScroll(Math.max(0, scrollY.get()), sectionStops.get());
    const scale = interpolate(
      awe,
      [0.4, 1, 2, 3, 4, 5],
      [0.92, 1, 1.09, 1.17, 1.23, 1.29],
      Extrapolation.CLAMP,
    );
    return { transform: [{ scale }] };
  });

  // Secondary micro-glint fades in by "Our promise" (level 2).
  const subGlintStyle = useAnimatedStyle(() => {
    "worklet";
    const awe = aweLevelAtScroll(Math.max(0, scrollY.get()), sectionStops.get());
    return { opacity: interpolate(awe, [1.4, 2.1], [0, 1], Extrapolation.CLAMP) };
  });

  // Starry-eye 4-point glints bloom from "Powered by Sarvam AI" (level 3) through peak level 5.
  const eyeStarStyle = useAnimatedStyle(() => {
    "worklet";
    const awe = aweLevelAtScroll(Math.max(0, scrollY.get()), sectionStops.get());
    const opacity = interpolate(awe, [2.3, 3.1], [0, 1], Extrapolation.CLAMP);
    const scale = interpolate(awe, [2.3, 3.2, 5], [0.55, 0.95, 1.18], Extrapolation.CLAMP);
    return { opacity, transform: [{ scale }] };
  });

  // Mouth scales unmistakably from small "o" (How it works) -> medium "o" (Our promise) -> big "O" (levels 3..5).
  const aweMouthStyle = useAnimatedStyle(() => {
    "worklet";
    const awe = aweLevelAtScroll(Math.max(0, scrollY.get()), sectionStops.get());
    const scaleX = interpolate(
      awe,
      [0.3, 1, 2, 3, 4, 5],
      [0.34, 0.54, 0.78, 1, 1.16, 1.3],
      Extrapolation.CLAMP,
    );
    const scaleY = interpolate(
      awe,
      [0.3, 1, 2, 3, 4, 5],
      [0.34, 0.52, 0.78, 1.02, 1.18, 1.34],
      Extrapolation.CLAMP,
    );
    return { transform: [{ scaleX }, { scaleY }] };
  });

  // Warm pink inner tongue inside the "O" appears as awe grows past "Our promise".
  const aweTongueStyle = useAnimatedStyle(() => {
    "worklet";
    const awe = aweLevelAtScroll(Math.max(0, scrollY.get()), sectionStops.get());
    return { opacity: interpolate(awe, [1.5, 2.3], [0, 1], Extrapolation.CLAMP) };
  });

  // Rosy cheek blush intensifies smoothly across all 5 sections.
  const blushStyle = useAnimatedStyle(() => {
    "worklet";
    const awe = aweLevelAtScroll(Math.max(0, scrollY.get()), sectionStops.get());
    return {
      opacity: interpolate(awe, [0.5, 1, 2, 3, 4, 5], [0, 0.2, 0.42, 0.62, 0.8, 0.94], Extrapolation.CLAMP),
    };
  });

  // Twin star sparkles pop around Kitty's ears starting at "Powered by Sarvam AI" (level 3) -> peak (level 5).
  const sparkleAuraStyle = useAnimatedStyle(() => {
    "worklet";
    const awe = aweLevelAtScroll(Math.max(0, scrollY.get()), sectionStops.get());
    const opacity = interpolate(awe, [2.4, 3.1, 5], [0, 0.72, 1], Extrapolation.CLAMP);
    const scale = interpolate(awe, [2.4, 3.2, 5], [0.65, 0.88, 1.12], Extrapolation.CLAMP);
    return { opacity, transform: [{ scale }] };
  });

  // Fond pink heart accent blooms when reaching "Built by" (level 4) and stays radiant at the footer (level 5).
  const heartAuraStyle = useAnimatedStyle(() => {
    "worklet";
    const awe = aweLevelAtScroll(Math.max(0, scrollY.get()), sectionStops.get());
    const opacity = interpolate(awe, [3.4, 4.1, 5], [0, 0.92, 1], Extrapolation.CLAMP);
    const scale = interpolate(awe, [3.4, 4.2, 5], [0.6, 0.96, 1.12], Extrapolation.CLAMP);
    return { opacity, transform: [{ scale }] };
  });

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: STAGE_TOP,
        left: 0,
        right: 0,
        zIndex: 18,
        alignItems: "center",
      }}
    >
      <Animated.View
        pointerEvents="box-none"
        style={[
          { width: STAGE_SIZE, height: STAGE_SIZE },
          { transformOrigin: [STAGE_SIZE / 2, RIM_IN_STAGE, 0] },
          stageStyle,
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("about.tapCat")}
          onPress={onPet}
          style={{ width: STAGE_SIZE, height: STAGE_SIZE }}
          className="active:opacity-95"
        >
          {/* Shoulders, scarf & upper forearms tucked directly behind the curtain lip. */}
          <CatLayer>{TORSO_AND_ARMS}</CatLayer>

          {/* Animated head & progressively scaling facial expressions. */}
          <Animated.View renderToHardwareTextureAndroid style={[FILL, around(470, 710), headMotionStyle]}>
            <CatLayer>{HEAD_BASE}</CatLayer>

            {/* Progressive rosy blush cheeks. */}
            <Animated.View pointerEvents="none" style={[FILL, blushStyle]}>
              <CatLayer>
                <Ellipse cx={332} cy={600} rx={36} ry={20} rotation={-10} origin="332, 600" fill={PINK} />
                <Ellipse cx={644} cy={546} rx={36} ry={20} rotation={-10} origin="644, 546" fill={PINK} />
              </CatLayer>
            </Animated.View>

            {/* Resting greeting face (crossfades out as user pulls curtain into section 1). */}
            <Animated.View pointerEvents="none" style={[FILL, restFaceStyle]}>
              <CatLayer>
                {REST_MOUTH}
                {restingEyes === "happy" ? LEFT_SHUT : null}
                {restingEyes === "happy" || restingEyes === "wink" ? RIGHT_SHUT : null}
              </CatLayer>
              <Animated.View style={[FILL, around(490, 500), blinkStyle]}>
                <CatLayer>
                  {restingEyes === "open" || restingEyes === "wink" ? LEFT_EYE_REST : null}
                  {restingEyes === "open" ? RIGHT_EYE_REST : null}
                </CatLayer>
              </Animated.View>
            </Animated.View>

            {/* Progressive scaling "Aww" expression (levels 1 -> 5). */}
            <Animated.View pointerEvents="none" style={[FILL, aweFaceOpacityStyle]}>
              {/* Left awe eye scaling around its center. */}
              <Animated.View style={[FILL, around(388, 524), aweEyeScaleStyle]}>
                <CatLayer>
                  <Ellipse cx={388} cy={524} rx={44} ry={48} rotation={-10} origin="388, 524" fill={DARK} />
                  <Ellipse
                    cx={404}
                    cy={504}
                    rx={12.5}
                    ry={14.5}
                    rotation={-18}
                    origin="404, 504"
                    fill="#FFFFFF"
                  />
                </CatLayer>
                <Animated.View style={[FILL, subGlintStyle]}>
                  <CatLayer>
                    <Circle cx={370} cy={544} r={7.5} fill="#FFFFFF" fillOpacity={0.9} />
                  </CatLayer>
                </Animated.View>
                <Animated.View style={[FILL, around(386, 528), eyeStarStyle]}>
                  <CatLayer>
                    <Path
                      d="M386 510L390 524L404 528L390 532L386 546L382 532L368 528L382 524Z"
                      fill="#FFF7CC"
                    />
                  </CatLayer>
                </Animated.View>
              </Animated.View>

              {/* Right awe eye scaling around its center. */}
              <Animated.View style={[FILL, around(586, 484), aweEyeScaleStyle]}>
                <CatLayer>
                  <Ellipse cx={586} cy={484} rx={42} ry={46} rotation={-10} origin="586, 484" fill={DARK} />
                  <Ellipse
                    cx={571}
                    cy={465}
                    rx={11.5}
                    ry={14}
                    rotation={-8}
                    origin="571, 465"
                    fill="#FFFFFF"
                  />
                </CatLayer>
                <Animated.View style={[FILL, subGlintStyle]}>
                  <CatLayer>
                    <Circle cx={604} cy={502} r={7} fill="#FFFFFF" fillOpacity={0.9} />
                  </CatLayer>
                </Animated.View>
                <Animated.View style={[FILL, around(588, 488), eyeStarStyle]}>
                  <CatLayer>
                    <Path
                      d="M588 471L592 484L605 488L592 492L588 505L584 492L571 488L584 484Z"
                      fill="#FFF7CC"
                    />
                  </CatLayer>
                </Animated.View>
              </Animated.View>

              {/* Scaling "o" -> "O" awe mouth anchored at upper lip so the jaw drops naturally as awe grows. */}
              <Animated.View style={[FILL, around(514, 558), aweMouthStyle]}>
                <CatLayer>
                  <Ellipse cx={514} cy={592} rx={34} ry={40} rotation={-8} origin="514, 592" fill={DARK} />
                </CatLayer>
                <Animated.View style={[FILL, aweTongueStyle]}>
                  <CatLayer>
                    <Path
                      d="M487 604C495 591 506 586 517 587C528 588 538 595 543 606C537 621 526 629 513 629C500 628 491 618 487 604Z"
                      fill={PINK}
                    />
                  </CatLayer>
                </Animated.View>
              </Animated.View>
            </Animated.View>

            {/* Celebratory sparkles blooming around Kitty's ears at levels 3..5. */}
            <Animated.View pointerEvents="none" style={[FILL, around(470, 260), sparkleAuraStyle]}>
              <CatLayer>
                <Path
                  d="M174 218L184 246L212 256L184 266L174 294L164 266L136 256L164 246Z"
                  fill={STAR_GOLD}
                />
                <Path
                  d="M724 186L734 212L760 222L734 232L724 258L714 232L688 222L714 212Z"
                  fill={STAR_GOLD}
                />
                <Path
                  d="M768 292L774 308L790 314L774 320L768 336L762 320L746 314L762 308Z"
                  fill={PAW_GREEN}
                />
              </CatLayer>
            </Animated.View>

            {/* Warm pink heart blooming at "Built by" (level 4) and footer (level 5). */}
            <Animated.View pointerEvents="none" style={[FILL, around(162, 356), heartAuraStyle]}>
              <CatLayer>
                <Path
                  d="M162 384C132 362 126 340 138 326C148 315 159 321 162 332C165 321 176 315 186 326C198 340 192 362 162 384Z"
                  fill={PINK}
                />
              </CatLayer>
            </Animated.View>
          </Animated.View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

/** Single sculpted 3-toed Dopify cat paw gripping the curtain edge (no heavy dark outlines). */
function SculptedPaw({
  side,
  scrollY,
  pullDir,
  pullEnergy,
}: {
  side: -1 | 1;
  scrollY: SharedValue<number>;
  pullDir: SharedValue<number>;
  pullEnergy: SharedValue<number>;
}) {
  const reducedMotion = useReducedMotion();

  const pawStyle = useAnimatedStyle(() => {
    "worklet";
    if (reducedMotion) {
      return {};
    }
    const y = Math.max(0, scrollY.get());
    const energy = pullEnergy.get();
    const dir = pullDir.get();
    const pullUp = energy * Math.max(0, dir);
    const rollDown = energy * Math.max(0, -dir);

    // Smooth continuous hand-over-hand cycle driven purely by scrollY (no per-frame animation restarts).
    const phase = y / 34 + (side === -1 ? 0 : Math.PI);
    const stroke = Math.sin(phase);
    const gripUp = Math.max(0, stroke);
    const reachDown = Math.max(0, -stroke);

    // Pulling curtain UP: alternating grip-and-hoist vs reach-down.
    // Rolling curtain DOWN: both paws gently open & guide the curtain smoothly downward.
    const translateX =
      pullUp * (-side * gripUp * 4.5 + side * reachDown * 2) + rollDown * (side * 7 + side * stroke * 1.5);
    const translateY = pullUp * (-gripUp * 8.5 + reachDown * 4) + rollDown * (-5 + Math.cos(phase) * 2.5);
    const rotate =
      pullUp * (-side * gripUp * 11 + side * reachDown * 5) + rollDown * (side * 12 + stroke * 3);
    const scaleX = 1 + pullUp * (gripUp * 0.05 - reachDown * 0.03) + rollDown * 0.04;
    const scaleY = 1 + pullUp * (-gripUp * 0.07 + reachDown * 0.06) - rollDown * 0.08;

    return {
      transform: [{ translateX }, { translateY }, { rotate: `${rotate}deg` }, { scaleX }, { scaleY }],
    };
  });

  // Subtle green toe-bean pads peek a bit more when Kitty opens her paws to unroll the curtain down.
  const padPeekStyle = useAnimatedStyle(() => {
    "worklet";
    const energy = pullEnergy.get();
    const dir = pullDir.get();
    const rollDown = energy * Math.max(0, -dir);
    return {
      opacity: interpolate(rollDown, [0, 1], [0.55, 1], Extrapolation.CLAMP),
    };
  });

  return (
    <Animated.View renderToHardwareTextureAndroid style={pawStyle}>
      <View style={{ width: 46, height: 34 }}>
        <Svg width={46} height={34} viewBox="0 0 46 34" accessible={false}>
          {/* Soft grounded shadow cast onto the top edge of the curtain. */}
          <Ellipse cx={23} cy={28.5} rx={18.5} ry={4.5} fill={DARK} fillOpacity={0.14} />
          {/* Rounded fluffy Dopify cat paw draping cleanly over the curtain lip. */}
          <Path
            d="M6 15C6 6 13.5 2 23 2C32.5 2 40 6 40 15V21C40 26.2 36.2 29.5 32.2 29.5C30 29.5 28.4 28.5 27.6 27.2C26.7 28.8 25 30 23 30C21 30 19.3 28.8 18.4 27.2C17.6 28.5 16 29.5 13.8 29.5C9.8 29.5 6 26.2 6 21Z"
            fill={FUR}
            stroke={FUR_STROKE}
            strokeWidth={1.3}
            strokeLinejoin="round"
          />
          {/* Subtle underside fur cushion shading so the paw stays crisp on light canvas too. */}
          <Path
            d="M8.5 22.5C9.8 26.5 12.6 28 15 27.5C16.8 27.2 17.8 26 18.4 24.8C19.3 26.8 21 28 23 28C25 28 26.7 26.8 27.6 24.8C28.2 26 29.2 27.2 31 27.5C33.4 28 36.2 26.5 37.5 22.5C36.8 26.8 34.4 29 32 29C29.8 29 28.3 28 27.6 26.8C26.6 28.5 25 29.5 23 29.5C21 29.5 19.4 28.5 18.4 26.8C17.7 28 16.2 29 14 29C11.6 29 9.2 26.8 8.5 22.5Z"
            fill={FUR_SHADE}
          />
          {/* Soft curved toe-division lines. */}
          <Path
            d="M17.8 20.5C17.8 23.6 18 25.6 18.4 26.8M28.2 20.5C28.2 23.6 28 25.6 27.6 26.8"
            fill="none"
            stroke="#B6BDC9"
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        </Svg>
        {/* Signature Dopify green toe-bean tips tucked under the curled paw fingers. */}
        <Animated.View pointerEvents="none" style={[FILL, padPeekStyle]}>
          <Svg width={46} height={34} viewBox="0 0 46 34" accessible={false}>
            <Ellipse cx={13.4} cy={25.4} rx={2.5} ry={1.7} fill={PAW_GREEN} />
            <Ellipse cx={23} cy={26.4} rx={2.8} ry={1.8} fill={PAW_GREEN} />
            <Ellipse cx={32.6} cy={25.4} rx={2.5} ry={1.7} fill={PAW_GREEN} />
          </Svg>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

/**
 * Kitty's two paws gripping the top rim of the curtain: rides 1:1 with the curtain rim from
 * REST_CURTAIN_TOP up to DOCKED_TOP using the exact same rim-locked transform as CurtainCatStage.
 */
export function CurtainPaws({
  scrollY,
  mountRoll,
  pullDir,
  pullEnergy,
}: {
  scrollY: SharedValue<number>;
  mountRoll: SharedValue<number>;
  pullDir: SharedValue<number>;
  pullEnergy: SharedValue<number>;
}) {
  const reducedMotion = useReducedMotion();

  const containerStyle = useAnimatedStyle(() => {
    "worklet";
    const clamped = Math.max(0, Math.min(scrollY.get(), CURTAIN_TRAVEL));
    const dock = interpolate(clamped, [40, CURTAIN_TRAVEL], [0, 1], Extrapolation.CLAMP);
    const scale = interpolate(dock, [0, 1], [1, DOCK_SCALE], Extrapolation.CLAMP);
    const rollOffset = reducedMotion ? 0 : -mountRoll.get() * 40;

    return {
      transform: [{ translateY: -clamped + rollOffset }, { scale }],
    };
  });

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{
        position: "absolute",
        top: REST_CURTAIN_TOP - 10,
        left: 0,
        right: 0,
        zIndex: 35,
        alignItems: "center",
      }}
    >
      <Animated.View
        style={[{ transformOrigin: [58, 10, 0] }, containerStyle]}
        className="flex-row items-center justify-center gap-6"
      >
        <SculptedPaw side={-1} scrollY={scrollY} pullDir={pullDir} pullEnergy={pullEnergy} />
        <SculptedPaw side={1} scrollY={scrollY} pullDir={pullDir} pullEnergy={pullEnergy} />
      </Animated.View>
    </View>
  );
}

const PLEAT_STOPS = [0.09, 0.21, 0.35, 0.5, 0.65, 0.79, 0.91] as const;

/**
 * Tactile top curtain hem & subtle rolled pleats inside the top of the About sheet.
 * Gives the sheet the clean physical feel of a scroll/curtain that gathers as Kitty pulls it up.
 */
export function CurtainTopHem({ scrollY }: { scrollY: SharedValue<number> }) {
  const sand = useColor("sand");
  const line = useColor("line");
  const reducedMotion = useReducedMotion();

  const pleatStyle = useAnimatedStyle(() => {
    "worklet";
    if (reducedMotion) {
      return {};
    }
    const y = Math.max(0, scrollY.get());
    const gather = interpolate(y, [0, CURTAIN_TRAVEL], [0, 1], Extrapolation.CLAMP);
    // Gentle rolling breath as Kitty pulls the curtain fabric through the top roller.
    const ripple = Math.sin(y / 28) * 0.04;
    return {
      transform: [{ scaleY: 1 - gather * 0.18 + ripple }],
    };
  });

  return (
    <View pointerEvents="none" className="-mx-5 -mt-5 mb-1 overflow-hidden rounded-t-[30px]">
      <Animated.View style={[{ height: 34, transformOrigin: "top" }, pleatStyle]}>
        <Svg width="100%" height={34} viewBox="0 0 360 34" preserveAspectRatio="none" accessible={false}>
          <Defs>
            <LinearGradient id="curtainRollLip" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={line} stopOpacity={0.55} />
              <Stop offset="0.35" stopColor={sand} stopOpacity={0.95} />
              <Stop offset="1" stopColor={sand} stopOpacity={0} />
            </LinearGradient>
            <LinearGradient id="curtainPleat" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={line} stopOpacity={0.75} />
              <Stop offset="0.7" stopColor={line} stopOpacity={0.22} />
              <Stop offset="1" stopColor={line} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={360} height={34} fill="url(#curtainRollLip)" />
          {PLEAT_STOPS.map((ratio) => (
            <Rect
              key={ratio}
              x={ratio * 360 - 8}
              y={0}
              width={16}
              height={30}
              rx={8}
              fill="url(#curtainPleat)"
            />
          ))}
          {/* Subtle top rolled-curtain seam curving gently across the top hem. */}
          <Path
            d="M0 9Q90 13 145 10Q180 12 215 10Q270 13 360 9"
            fill="none"
            stroke={line}
            strokeWidth={1.6}
            strokeOpacity={0.85}
          />
        </Svg>
      </Animated.View>
      <View className="-mt-4 h-1 w-10 self-center rounded-full bg-line-deep opacity-70" />
    </View>
  );
}

/**
 * Crisp docked curtain roller edge that fades in seamlessly at DOCKED_TOP once Kitty pulls the sheet up,
 * so cards visually glide right under the rolled curtain rim with subtle fabric roll motion.
 */
export function DockedCurtainRoller({ scrollY }: { scrollY: SharedValue<number> }) {
  const canvas = useColor("canvas");
  const sand = useColor("sand");
  const line = useColor("line");
  const reducedMotion = useReducedMotion();

  const barStyle = useAnimatedStyle(() => {
    "worklet";
    return {
      opacity: interpolate(
        scrollY.get(),
        [CURTAIN_TRAVEL - 14, CURTAIN_TRAVEL + 4],
        [0, 1],
        Extrapolation.CLAMP,
      ),
    };
  });

  const sheenStyle = useAnimatedStyle(() => {
    "worklet";
    if (reducedMotion) {
      return {};
    }
    const y = Math.max(0, scrollY.get() - CURTAIN_TRAVEL);
    const wave = Math.sin(y / 22);
    return {
      opacity: 0.45 + Math.abs(wave) * 0.3,
      transform: [{ translateY: wave * 1.5 }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          top: DOCKED_TOP,
          left: 0,
          right: 0,
          height: 28,
          zIndex: 25,
          overflow: "hidden",
        },
        barStyle,
      ]}
      className="rounded-t-[30px] border-t border-line"
    >
      <Svg width="100%" height={28} viewBox="0 0 360 28" preserveAspectRatio="none" accessible={false}>
        <Defs>
          <LinearGradient id="dockedRollerShade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sand} stopOpacity={0.96} />
            <Stop offset="0.45" stopColor={canvas} stopOpacity={0.85} />
            <Stop offset="1" stopColor={canvas} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={360} height={28} fill="url(#dockedRollerShade)" />
      </Svg>
      <Animated.View
        style={[
          {
            position: "absolute",
            top: 4,
            left: 24,
            right: 24,
            height: 2,
            borderRadius: 1,
            backgroundColor: line,
          },
          sheenStyle,
        ]}
      />
    </Animated.View>
  );
}
