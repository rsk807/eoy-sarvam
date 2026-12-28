import { useIsFocused } from "expo-router";
import { useEffect } from "react";
import type { ReactElement, ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, SvgXml } from "react-native-svg";

import { clothesXml, scarfOf } from "@/cat-clothes";
import type { Outfit, Scarf } from "@/cat-clothes";
import { useSettings } from "@/settings";

// The colours belong to the drawing, so they are the same in both themes.
const FUR = "#F7F7F9";
const DARK = "#0E141B";
const PINK = "#F2798D";
const PAW = "#58C211";

/** The part of the drawing that every layer covers. It has room for what the cat holds. */
const SHEET = { x: 80, y: 180, width: 920, height: 760 };
/** The cat itself, which decides how large it is on the screen. */
const CAT = { x: 180, y: 205, width: 690, height: 685 };
export const CAT_RATIO = CAT.height / CAT.width;

const SPRING = { duration: 460, dampingRatio: 0.55 };
const LOOP = { reduceMotion: ReduceMotion.System };

type Prop = "glass" | "book" | "dumbbell" | "phone";
export type Pose = {
  eyes?: "open" | "happy" | "wink" | "asleep";
  smile?: boolean;
  arm?: "up" | "down" | "stop" | "wave" | "slap";
  holds?: Prop | undefined;
  /** How far the head leans, in degrees. */
  tilt?: number;
};

const HELD: Record<Exclude<Prop, "book">, ReactElement> = {
  glass: (
    <>
      <Path
        d="M716 372H862L842 556Q840 572 824 572H754Q738 572 736 556Z"
        fill="#FFFFFF"
        fillOpacity={0.34}
        stroke="#FFFFFF"
        strokeWidth={9}
        strokeLinejoin="round"
      />
      <Path
        d="M728 440Q760 424 790 440T850 440L838 550Q836 562 824 562H756Q742 562 740 550Z"
        fill="#5FD3F3"
      />
    </>
  ),
  dumbbell: (
    <>
      <Rect x={640} y={548} width={290} height={22} rx={11} fill="#8B94A5" />
      <Rect x={630} y={488} width={44} height={142} rx={16} fill="#E3E8F1" />
      <Rect x={600} y={512} width={34} height={94} rx={14} fill="#FBBF24" />
      <Rect x={896} y={488} width={44} height={142} rx={16} fill="#E3E8F1" />
      <Rect x={936} y={512} width={34} height={94} rx={14} fill="#FBBF24" />
    </>
  ),
  phone: (
    <>
      <Rect
        x={716}
        y={350}
        width={136}
        height={236}
        rx={26}
        fill="#111318"
        stroke="#FFFFFF"
        strokeWidth={7}
      />
      <Path d="M784 500c-40-30-46-52-32-68 12-13 26-7 32 6 6-13 20-19 32-6 14 16 8 38-32 68z" fill={PINK} />
    </>
  ),
};

const ARM = (
  <>
    <Path
      d="M640 690C685 641 703 603 720 562C730 537 750 521 778 521C812 521 840 548 840 588C840 665 745 775 670 821L590 800Z"
      fill={FUR}
    />
    <Ellipse cx={753} cy={564.5} rx={12.5} ry={15} fill={PAW} />
    <Ellipse cx={788.5} cy={568.5} rx={13.3} ry={16} fill={PAW} />
    <Ellipse cx={811} cy={595.7} rx={12} ry={14.2} fill={PAW} />
    <Path
      d="M765 586.5C782 586.5 794 600 794 618C794 630 788 639 779 639C770 639 763 631 742 623C737 620 735 615 735 610C736 597 750 586.5 765 586.5Z"
      fill={PAW}
    />
  </>
);

const bodyOf = (scarf: Scarf) => (
  <>
    <Defs>
      <LinearGradient id="scarf" gradientUnits="userSpaceOnUse" x1={330} y1={715} x2={570} y2={860}>
        <Stop offset="0" stopColor={scarf.light} />
        <Stop offset="0.5" stopColor={scarf.middle} />
        <Stop offset="1" stopColor={scarf.deep} />
      </LinearGradient>
      <LinearGradient id="knot" gradientUnits="userSpaceOnUse" x1={210} y1={705} x2={315} y2={755}>
        <Stop offset="0" stopColor={scarf.light} />
        <Stop offset="1" stopColor={scarf.middle} />
      </LinearGradient>
      <LinearGradient id="fold" gradientUnits="userSpaceOnUse" x1={260} y1={728} x2={328} y2={728}>
        <Stop offset="0" stopColor={scarf.middle} />
        <Stop offset="1" stopColor={scarf.shadow} />
      </LinearGradient>
    </Defs>
    <Path d="M300 698L340 708L326 722Z" fill={scarf.back} />
    <Path
      d="M326 717C305 700 280 692 253 692C225 692 206 702 206 719C206 745 242 780 289 779L332 738Z"
      fill="url(#knot)"
    />
    <Path
      d="M260 728C275 723 294 724 313 727C314 720 317 715 321 713L334 718V738L316 750L313 742C295 740 275 735 260 728Z"
      fill="url(#fold)"
    />
    <Path d="M329 737C285 775 255 825 243 875V892H686C681 865 676 842 670 821L655 674L560 720Z" fill={FUR} />
    <Path
      d="M389 825C378 845 370 866 366 892H385C387 866 390 847 393 829C394 823 391 821 389 825Z"
      fill="#C3C5C4"
    />
    <Path d="M328 738C350 785 440 860 530 887H575C615 850 645 780 652 700L560 800Z" fill="#DEDEE0" />
    <Path
      d="M337 710C440 722 545 700 643 656C652 658 656 667 655 678C647 750 607 822 569 859C561 870 545 871 525 867C460 848 385 790 332 742C323 731 325 716 337 710Z"
      fill="url(#scarf)"
    />
    <Path
      d="M490 723L538 716C566 715 584 738 584 763C584 785 570 802 550 807L497 819.5Q493.5 820 492.5 816L490 797C490 782 500 776 514 764L533 785C550 782 560 775 560 760C559 747 548 739 535 740L492 745.5Q488 746 487.5 742L486.5 728Q486.5 724 490 723Z"
      fill="#FFFFFF"
    />
    <Path
      d="M517 748.5L548 761.5Q552 764 549 767L520 796.5Q517.5 798.5 517 795L513.5 752Q513.5 747.5 517 748.5Z"
      fill={scarf.light}
    />
  </>
);

const HEAD = (
  <>
    <Defs>
      <LinearGradient id="left" gradientUnits="userSpaceOnUse" x1={215} y1={420} x2={330} y2={395}>
        <Stop offset="0" stopColor="#66CC18" />
        <Stop offset="1" stopColor="#38A008" />
      </LinearGradient>
      <LinearGradient id="right" gradientUnits="userSpaceOnUse" x1={545} y1={350} x2={640} y2={320}>
        <Stop offset="0" stopColor="#40AB0B" />
        <Stop offset="1" stopColor="#64CB16" />
      </LinearGradient>
    </Defs>
    <Path
      d="M225 294C270 294 335 324 390 367C415 356 440 350 468 349C500 285 560 220 612 220C650 220 690 345 685 457C706 480 717 504 717 530C717 580 685 625 643 656C545 700 440 722 337 710C275 699 226 650 226 592Q226 575 231 560C197 510 181 450 181 395C182 340 193 294 225 294Z"
      fill="#FAFAFC"
    />
    <Path
      d="M238 338C265 338 305 363 334 395C295 422 263 468 245 516C227 487 215 445 215 402C215 365 222 338 238 338Z"
      fill="url(#left)"
    />
    <Path
      d="M611 268.5C632 268 662 352 659 428C627 394 590 368 543 353.5C560 308 592 270 611 268.5Z"
      fill="url(#right)"
    />
    <G fill={DARK}>
      <Path d="M646 531C658 521 678 512 698 511.5C706 512 706 521 699 521.5C682 521 666 526 652 535C647 537 643 534 646 531Z" />
      <Path d="M648 553C665 550 682 552 695 559C701 562 698 570 692 568C679 562 664 560 648 560.5C643 560 643 554 648 553Z" />
      <Path d="M341 590C315 586 288 589 264 600C257 604 262 612 268 609C290 600 314 598 341 598C347 598 347 591 341 590Z" />
      <Path d="M352 614C328 618 304 629 287 646C282 652 289 658 295 653C312 638 331 628 354 621C359 619 358 614 352 614Z" />
    </G>
  </>
);

const LAUGH = (
  <>
    <Path
      d="M488 524C488 516 503 513 514 513C522 513 524 518 522 523C520 529 516 533 512 535L513 543C524 552 535 554 545 551C549 549 551 546 553 543C555 540 559 542 558 547C558 550 555 552 553.5 553C554 570 552 588 548 602L480 600C473 588 469 578 466 569C462 567 459 565 459 561C460 558 463 557 467 560C476 565 486 565 495 561C502 557 507 551 509 544L507 536C497 535 488 530 488 524Z"
      fill={DARK}
    />
    <Path
      d="M480 600C490 584 500 579.5 512 579.5C527 580 541 590 548 602C542 620 533 628 518 628C503 627 489 614 480 600Z"
      fill={PINK}
    />
  </>
);

const QUIET = (
  <>
    <Path
      d="M488 524C488 516 503 513 514 513C522 513 524 518 522 523C520 529 516 534 509 536C498 535 488 530 488 524Z"
      fill={DARK}
    />
    <Path
      d="M466 560C480 574 502 568 510 542C520 562 544 562 555 545"
      fill="none"
      stroke={DARK}
      strokeWidth={11}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </>
);

const LEFT_EYE = (
  <>
    <Path
      d="M352 576C336 562 327 543 327 524C328 490 350 468 378 468C412 468 440 505 440 541C440 565 428 579 411 579C390 579 372 552 372 525C372 500 384 486 398 484C392 481 387 480 382 480C356 480 339 505 339 532C339 550 344 565 352 576Z"
      fill={DARK}
    />
    <Ellipse cx={407.5} cy={504.5} rx={10.8} ry={13} fill="#FFFFFF" />
  </>
);
const RIGHT_EYE = (
  <>
    <Path
      d="M633 520C637 512 639 504 639 495C636 460 610 424 580 424C558 424 544 444 544 470C544 505 566 539 588 539C602 539 611 526 611 506C610 476 590 443 562 443C567 438 573 436 581 436C607 437 634 475 633 520Z"
      fill={DARK}
    />
    <Ellipse cx={562.7} cy={466} rx={9.8} ry={13} fill="#FFFFFF" />
  </>
);
const SHUT = { fill: "none", stroke: DARK, strokeWidth: 19, strokeLinecap: "round" } as const;
const LEFT_SHUT = <Path d="M334 552C344 502 414 488 440 532" {...SHUT} />;
const RIGHT_SHUT = <Path d="M546 498C552 446 616 434 640 478" {...SHUT} />;
const ASLEEP = <Path d="M334 530C354 566 418 560 440 520M546 484C566 514 618 502 638 462" {...SHUT} />;

const PAGE = { fill: "#FFFFFF", stroke: "#8EA6FF", strokeWidth: 13, strokeLinejoin: "round" } as const;
const BOOK = (
  <>
    <Path d="M250 800Q350 752 448 800V920Q350 876 250 920Z" {...PAGE} />
    <Path d="M646 800Q546 752 448 800V920Q546 876 646 920Z" {...PAGE} />
    <Path
      d="M286 826Q350 804 414 828M286 856Q350 834 414 858M482 828Q546 804 610 826M482 858Q546 834 610 856"
      fill="none"
      stroke="#B9C3D6"
      strokeWidth={8}
      strokeLinecap="round"
    />
  </>
);

const FILL = { position: "absolute", width: "100%", height: "100%" } as const;

/** Each part that moves is a picture of its own, so moving it does not draw anything again. */
function Layer({ children }: { children: ReactNode }) {
  return (
    <Svg style={FILL} viewBox={`${SHEET.x} ${SHEET.y} ${SHEET.width} ${SHEET.height}`}>
      {children}
    </Svg>
  );
}

function Clothes({ ids }: { ids: Array<string | undefined> }) {
  const xml = clothesXml(ids, `${SHEET.x} ${SHEET.y} ${SHEET.width} ${SHEET.height}`);
  return xml ? <SvgXml xml={xml} width="100%" height="100%" style={FILL} /> : null;
}

const ANGLES = { up: 0, down: 118, stop: 9, wave: 0, slap: 0 };
const REACH = { up: 1, down: 0.8, stop: 1.2, wave: 1, slap: 1 };

const useArm = (arm: NonNullable<Pose["arm"]>, moving: boolean) => {
  const angle = useSharedValue(ANGLES[arm]);
  const reach = useSharedValue(REACH[arm]);
  useEffect(() => {
    const settle = withSpring(ANGLES[arm], SPRING);
    const swing = (to: number) => withTiming(to, { duration: 190, easing: Easing.inOut(Easing.quad) });
    if (arm === "wave" && moving) {
      const wave = withSequence(settle, swing(17), swing(-9), swing(17), swing(-9), swing(0));
      angle.set(
        withRepeat(withSequence(wave, withDelay(700, swing(0))), -1, false, undefined, LOOP.reduceMotion),
      );
    } else if (arm === "slap") {
      angle.set(withSequence(withTiming(-20, { duration: 110 }), settle));
    } else {
      angle.set(settle);
    }
    const stretch = withSpring(REACH[arm], SPRING);
    reach.set(arm === "slap" ? withSequence(withTiming(1.3, { duration: 110 }), stretch) : stretch);
  }, [angle, reach, arm, moving]);
  return useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.get()}deg` }, { scale: reach.get() }] }));
};

type CatProps = Pose & {
  width: number;
  /** Instead of what they chose for it, for trying things on. */
  outfit?: Outfit;
  /** It hops each time this number changes. */
  hops?: number;
};

/** The app icon. */
export function Logo({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="69 92 760 760">
      <Rect x={69} y={92} width={760} height={760} fill={DARK} />
      {HEAD}
      {LAUGH}
      {LEFT_EYE}
      {RIGHT_EYE}
    </Svg>
  );
}

/** Only the head, the same picture as cat-head.png. Drawn, because loading a picture takes a moment. */
export function CatHead({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="169 186 560 560">
      {HEAD}
      {LAUGH}
      {LEFT_EYE}
      {RIGHT_EYE}
    </Svg>
  );
}

const FACE = "150 165 600 600";

/** The cat as a round picture of its owner. */
export function CatFace({ size }: { size: number }) {
  const outfit = useSettings((settings) => settings.outfit);
  const clothes = clothesXml([outfit.neck, outfit.face, outfit.hat], FACE);
  return (
    <View className="overflow-hidden rounded-full bg-brand" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={FACE}>
        {bodyOf(scarfOf(outfit))}
        {HEAD}
        {LAUGH}
        {LEFT_EYE}
        {RIGHT_EYE}
      </Svg>
      {clothes ? <SvgXml xml={clothes} width={size} height={size} style={{ position: "absolute" }} /> : null}
    </View>
  );
}

/** Our mascot. It breathes, blinks and waves by itself, and moves into each new pose. */
export function Cat(props: CatProps) {
  return <MovingCat {...props} moving={useIsFocused()} />;
}

/** The same cat outside a screen, where nothing tells it whether people can see it. */
export function MovingCat({
  moving,
  width,
  eyes = "open",
  smile = true,
  arm = "up",
  holds,
  tilt = 0,
  hops = 0,
  outfit,
}: CatProps & { moving: boolean }) {
  const chosen = useSettings((settings) => settings.outfit);
  const worn = outfit ?? chosen;
  const unit = width / CAT.width;
  const around = (x: number, y: number) => ({
    transformOrigin: [(x - SHEET.x) * unit, (y - SHEET.y) * unit, 0],
  });

  const breath = useSharedValue(1);
  const lids = useSharedValue(1);
  useEffect(() => {
    if (!moving) {
      breath.set(1);
      lids.set(1);
      return;
    }
    const breathe = withTiming(1.014, { duration: 1700, easing: Easing.inOut(Easing.quad) });
    breath.set(withRepeat(breathe, -1, true, undefined, LOOP.reduceMotion));
    const blink = withSequence(
      withDelay(4200, withTiming(0.08, { duration: 80 })),
      withTiming(1, { duration: 120 }),
    );
    lids.set(withRepeat(blink, -1, false, undefined, LOOP.reduceMotion));
  }, [breath, lids, moving]);

  const lean = useSharedValue(tilt);
  useEffect(() => {
    lean.set(withSpring(tilt, SPRING));
  }, [lean, tilt]);

  const lift = useSharedValue(0);
  useEffect(() => {
    if (hops > 0) {
      lift.set(withSequence(withTiming(-0.08, { duration: 170 }), withSpring(0, SPRING)));
    }
  }, [lift, hops]);

  const whole = useAnimatedStyle(() => ({
    transform: [{ translateY: lift.get() * width }, { scaleY: breath.get() }],
  }));
  const head = useAnimatedStyle(() => ({ transform: [{ rotate: `${lean.get()}deg` }] }));
  const blinking = useAnimatedStyle(() => ({ transform: [{ scaleY: lids.get() }] }));
  const armStyle = useArm(arm, moving);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ width, height: width * CAT_RATIO }}
    >
      <Animated.View
        style={[
          {
            position: "absolute",
            left: (SHEET.x - CAT.x) * unit,
            top: (SHEET.y - CAT.y) * unit,
            width: SHEET.width * unit,
            height: SHEET.height * unit,
          },
          around(460, 890),
          whole,
        ]}
      >
        {/* On a layer of the graphics chip, because Android draws a turned picture with rough edges otherwise. */}
        <Animated.View renderToHardwareTextureAndroid style={[FILL, around(668, 770), armStyle]}>
          <Layer>
            {holds && holds !== "book" ? HELD[holds] : null}
            {ARM}
          </Layer>
        </Animated.View>
        <Layer>{bodyOf(scarfOf(worn))}</Layer>
        <Clothes ids={[worn.neck]} />
        <Animated.View renderToHardwareTextureAndroid style={[FILL, around(450, 700), head]}>
          <Layer>
            {HEAD}
            {smile ? LAUGH : QUIET}
            {eyes === "happy" ? LEFT_SHUT : null}
            {eyes === "happy" || eyes === "wink" ? RIGHT_SHUT : null}
            {eyes === "asleep" ? ASLEEP : null}
          </Layer>
          <Animated.View style={[FILL, around(490, 500), blinking]}>
            <Layer>
              {eyes === "open" || eyes === "wink" ? LEFT_EYE : null}
              {eyes === "open" ? RIGHT_EYE : null}
            </Layer>
          </Animated.View>
          <Clothes ids={[worn.face, worn.hat]} />
        </Animated.View>
        {holds === "book" ? <Layer>{BOOK}</Layer> : null}
      </Animated.View>
    </View>
  );
}
