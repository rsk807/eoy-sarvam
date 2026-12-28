import { nativeApplicationVersion } from "expo-application";
import Constants from "expo-constants";
import { useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Modal, Pressable, Text, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useReducedMotion,
  useScrollOffset,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { Cat } from "@/cat";
import type { Pose } from "@/cat";
import { useColor } from "@/colors";
import type { ColorName } from "@/colors";
import { BackButton, CARD, TYPE, useGoBack } from "@/design";
import { CURRENCIES } from "@/me";
import { Pop, Rise } from "@/motion";
import { Scene } from "@/scene";
import { SectionTitle } from "@/section-title";
import { SpeechBubble } from "@/speech-bubble";
import { COINS, Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

const APP_NAME = "Dopify";
const COPYRIGHT_YEAR = new Date().getFullYear();
const SARVAM_HOST = "sarvam.ai";
const SARVAM_URL = "https://www.sarvam.ai";
const openUrl = (url: string) => void Linking.openURL(url);

// Matches the cat drawing palette in src/cat.tsx so the gripping paws and maker avatars stay consistent in both themes.
const PAW_FUR = "#F7F7F9";
const PAW_OUTLINE = "#0E141B";
const PAW_PAD = "#58C211";
const CAT_HEAD_SILHOUETTE =
  "M225 294C270 294 335 324 390 367C415 356 440 350 468 349C500 285 560 220 612 220C650 220 690 345 685 457C706 480 717 504 717 530C717 580 685 625 643 656C545 700 440 722 337 710C275 699 226 650 226 592Q226 575 231 560C197 510 181 450 181 395C182 340 193 294 225 294Z";
const CAT_EAR_LEFT =
  "M238 338C265 338 305 363 334 395C295 422 263 468 245 516C227 487 215 445 215 402C215 365 222 338 238 338Z";
const CAT_EAR_RIGHT =
  "M611 268.5C632 268 662 352 659 428C627 394 590 368 543 353.5C560 308 592 270 611 268.5Z";
const CAT_EYE_LEFT =
  "M352 576C336 562 327 543 327 524C328 490 350 468 378 468C412 468 440 505 440 541C440 565 428 579 411 579C390 579 372 552 372 525C372 500 384 486 398 484C392 481 387 480 382 480C356 480 339 505 339 532C339 550 344 565 352 576Z";
const CAT_EYE_RIGHT =
  "M633 520C637 512 639 504 639 495C636 460 610 424 580 424C558 424 544 444 544 470C544 505 566 539 588 539C602 539 611 526 611 506C610 476 590 443 562 443C567 438 573 436 581 436C607 437 634 475 633 520Z";
const CAT_MOUTH_LAUGH =
  "M488 524C488 516 503 513 514 513C522 513 524 518 522 523C520 529 516 533 512 535L513 543C524 552 535 554 545 551C549 549 551 546 553 543C555 540 559 542 558 547C558 550 555 552 553.5 553C554 570 552 588 548 602L480 600C473 588 469 578 466 569C462 567 459 565 459 561C460 558 463 557 467 560C476 565 486 565 495 561C502 557 507 551 509 544L507 536C497 535 488 530 488 524Z";
const CAT_TONGUE =
  "M480 600C490 584 500 579.5 512 579.5C527 580 541 590 548 602C542 620 533 628 518 628C503 627 489 614 480 600Z";
const SETTLE = { duration: 240, easing: Easing.out(Easing.cubic) };

/** Where the sheet rim docks at the top once Kitty pulls it all the way up. */
const DOCKED_TOP = 92;
/** Vertical distance the sheet rim travels from resting (240) up to docked (92). */
const SHEET_TRAVEL = 148;
/** Resting top of the 136x135 Cat box so her chin meets the resting sheet rim at y = 240. */
const KITTY_REST_TOP = 152;

type GreetingKey = "about.greetingIntro" | "about.greetingEarn" | "about.greetingAgent";

/** All poses keep arm="down" so Kitty only shows her two paws gripping the top edge of the sheet. */
const CAT_GREETINGS: ReadonlyArray<{ key: GreetingKey; pose: Pose }> = [
  { key: "about.greetingIntro", pose: { arm: "down", eyes: "happy", smile: true, tilt: 0 } },
  { key: "about.greetingEarn", pose: { arm: "down", eyes: "wink", smile: true, tilt: 4 } },
  { key: "about.greetingAgent", pose: { arm: "down", eyes: "happy", smile: true, tilt: -4 } },
];

const HOW_IT_WORKS_STEPS: ReadonlyArray<{
  icon: IconName;
  color: ColorName;
  titleKey: "about.stepLocked" | "about.stepEarn" | "about.stepSpend";
  noteKey: "about.stepLockedNote" | "about.stepEarnNote" | "about.stepSpendNote";
}> = [
  {
    icon: "lock",
    color: "ink",
    titleKey: "about.stepLocked",
    noteKey: "about.stepLockedNote",
  },
  {
    icon: "coins",
    color: "strength",
    titleKey: "about.stepEarn",
    noteKey: "about.stepEarnNote",
  },
  {
    icon: "hourglass",
    color: "good",
    titleKey: "about.stepSpend",
    noteKey: "about.stepSpendNote",
  },
];

const PRIVACY_PROMISES: ReadonlyArray<{
  icon: IconName;
  color: ColorName;
  titleKey:
    | "about.promiseOfflineTitle"
    | "about.promiseContactsTitle"
    | "about.promisePhotosTitle"
    | "about.promiseLaptopTitle";
  noteKey: "about.promiseOffline" | "about.promiseContacts" | "about.promisePhotos" | "about.promiseLaptop";
}> = [
  {
    icon: "wifi-off",
    color: "health",
    titleKey: "about.promiseOfflineTitle",
    noteKey: "about.promiseOffline",
  },
  {
    icon: "phone",
    color: "charisma",
    titleKey: "about.promiseContactsTitle",
    noteKey: "about.promiseContacts",
  },
  {
    icon: "camera-off",
    color: "strength",
    titleKey: "about.promisePhotosTitle",
    noteKey: "about.promisePhotos",
  },
  {
    icon: "laptop",
    color: "mind",
    titleKey: "about.promiseLaptopTitle",
    noteKey: "about.promiseLaptop",
  },
];

const SARVAM_MODELS: ReadonlyArray<{
  name: string;
  key: "about.bulbul" | "about.translate" | "about.model105b" | "about.saaras" | "about.tokenFactory";
  icon: IconName;
  color: ColorName;
}> = [
  { name: "Bulbul", key: "about.bulbul", icon: "audio-lines", color: "mind" },
  { name: "Sarvam Translate", key: "about.translate", icon: "languages", color: "health" },
  { name: "Sarvam 105B", key: "about.model105b", icon: "brain", color: "charisma" },
  { name: "Saaras", key: "about.saaras", icon: "mic", color: "strength" },
  { name: "Token Factory", key: "about.tokenFactory", icon: "scan-eye", color: "good" },
];

type TeamCatVariant = "shades" | "glasses" | "headphones";

const TEAM_MEMBERS: ReadonlyArray<{
  variant: TeamCatVariant;
  name: string;
  handle: string;
  soft: string;
}> = [
  { variant: "shades", name: "Yashraj Narke", handle: "@yashraj-n", soft: "bg-mind-soft" },
  { variant: "glasses", name: "Sushant Kumar", handle: "@rsk807", soft: "bg-health-soft" },
  { variant: "headphones", name: "Dhiraj Rajput", handle: "@dhiraj-rajput", soft: "bg-charisma-soft" },
];
type TeamMember = (typeof TEAM_MEMBERS)[number];

// Official GitHub Invertocat mark (Simple Icons, CC0).
const GITHUB_MARK =
  "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";

const KNOW_MORE_LINKS: ReadonlyArray<{
  kind: "github" | "website";
  titleKey: "about.github" | "about.website";
  note: string;
  url: string;
}> = [
  {
    kind: "github",
    titleKey: "about.github",
    note: "github.com/yashraj-n/dopify",
    url: "https://github.com/yashraj-n/dopify",
  },
  {
    kind: "website",
    titleKey: "about.website",
    note: "dopify.antiroot.tech",
    url: "https://dopify.antiroot.tech",
  },
];

/** Official GitHub Invertocat logo, clean and sized to match other row icons. */
function GitHubLogo() {
  const glyphColor = useColor("ink");
  return (
    <View className="w-8 items-center justify-center">
      <Svg width={24} height={24} viewBox="0 0 24 24" accessible={false}>
        <Path d={GITHUB_MARK} fill={glyphColor} />
      </Svg>
    </View>
  );
}

/** Official Dopify website logo (matches apps/api/public/icon.svg) cleanly framed as an app icon. */
function WebsiteLogo() {
  return (
    <View className="h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-line">
      <Svg width={32} height={32} viewBox="128 136 745 751" accessible={false}>
        <Defs>
          <LinearGradient id="siteEarL" gradientUnits="userSpaceOnUse" x1="215" y1="420" x2="330" y2="395">
            <Stop stopColor="#66CC18" />
            <Stop offset="1" stopColor="#38A008" />
          </LinearGradient>
          <LinearGradient id="siteEarR" gradientUnits="userSpaceOnUse" x1="545" y1="350" x2="640" y2="320">
            <Stop stopColor="#40AB0B" />
            <Stop offset="1" stopColor="#64CB16" />
          </LinearGradient>
          <LinearGradient id="siteScarf" gradientUnits="userSpaceOnUse" x1="330" y1="715" x2="570" y2="860">
            <Stop stopColor="#6EDA1A" />
            <Stop offset="0.5" stopColor="#5AC611" />
            <Stop offset="1" stopColor="#50BB0C" />
          </LinearGradient>
          <LinearGradient id="siteKnot" gradientUnits="userSpaceOnUse" x1="210" y1="705" x2="315" y2="755">
            <Stop stopColor="#74DC20" />
            <Stop offset="1" stopColor="#53BF10" />
          </LinearGradient>
          <LinearGradient id="siteFold" gradientUnits="userSpaceOnUse" x1="260" y1="728" x2="328" y2="728">
            <Stop stopColor="#4DB811" />
            <Stop offset="1" stopColor="#2D980B" />
          </LinearGradient>
        </Defs>
        <Path fill="#0E141B" d="M128 136H873V887H128Z" />
        <Path fill="#1C5E12" d="M300 698L340 708L326 722Z" />
        <Path
          fill="url(#siteKnot)"
          d="M326 717C305 700 280 692 253 692C225 692 206 702 206 719C206 745 242 780 289 779L332 738Z"
        />
        <Path
          fill="url(#siteFold)"
          d="M260 728C275 723 294 724 313 727C314 720 317 715 321 713L334 718V738L316 750L313 742C295 740 275 735 260 728Z"
        />
        <Path
          fill="#F7F7F9"
          d="M329 737C285 775 255 825 243 875V890H685C681 865 676 842 670 821C745 775 840 665 840 588C840 548 812 521 778 521C750 521 730 537 720 562C703 603 685 641 655 674L560 720Z"
        />
        <Path
          fill="#C3C5C4"
          d="M389 825C378 845 370 866 366 890H385C387 866 390 847 393 829C394 823 391 821 389 825Z"
        />
        <Path fill="#DEDEE0" d="M328 738C350 785 440 860 530 887H575C615 850 645 780 652 700L560 800Z" />
        <Path
          fill="url(#siteScarf)"
          d="M337 710C440 722 545 700 643 656C652 658 656 667 655 678C647 750 607 822 569 859C561 870 545 871 525 867C460 848 385 790 332 742C323 731 325 716 337 710Z"
        />
        <Path
          fill="#FFFFFF"
          d="M490 723L538 716C566 715 584 738 584 763C584 785 570 802 550 807L497 819.5Q493.5 820 492.5 816L490 797C490 782 500 776 514 764L533 785C550 782 560 775 560 760C559 747 548 739 535 740L492 745.5Q488 746 487.5 742L486.5 728Q486.5 724 490 723Z"
        />
        <Path
          fill="#74DB1D"
          d="M517 748.5L548 761.5Q552 764 549 767L520 796.5Q517.5 798.5 517 795L513.5 752Q513.5 747.5 517 748.5Z"
        />
        <Path
          fill="#FAFAFC"
          d="M225 294C270 294 335 324 390 367C415 356 440 350 468 349C500 285 560 220 612 220C650 220 690 345 685 457C706 480 717 504 717 530C717 580 685 625 643 656C545 700 440 722 337 710C275 699 226 650 226 592Q226 575 231 560C197 510 181 450 181 395C182 340 193 294 225 294Z"
        />
        <Path
          fill="url(#siteEarL)"
          d="M238 338C265 338 305 363 334 395C295 422 263 468 245 516C227 487 215 445 215 402C215 365 222 338 238 338Z"
        />
        <Path
          fill="url(#siteEarR)"
          d="M611 268.5C632 268 662 352 659 428C627 394 590 368 543 353.5C560 308 592 270 611 268.5Z"
        />
        <Path
          fill="#0E141B"
          d="M352 576C336 562 327 543 327 524C328 490 350 468 378 468C412 468 440 505 440 541C440 565 428 579 411 579C390 579 372 552 372 525C372 500 384 486 398 484C392 481 387 480 382 480C356 480 339 505 339 532C339 550 344 565 352 576Z"
        />
        <Ellipse
          fill="#FFFFFF"
          cx={407.5}
          cy={504.5}
          rx={10.8}
          ry={13}
          rotation={-22}
          origin="407.5, 504.5"
        />
        <Path
          fill="#0E141B"
          d="M633 520C637 512 639 504 639 495C636 460 610 424 580 424C558 424 544 444 544 470C544 505 566 539 588 539C602 539 611 526 611 506C610 476 590 443 562 443C567 438 573 436 581 436C607 437 634 475 633 520Z"
        />
        <Ellipse fill="#FFFFFF" cx={562.7} cy={466} rx={9.8} ry={13} rotation={-6} origin="562.7, 466" />
        <G fill="#0E141B">
          <Path d="M646 531C658 521 678 512 698 511.5C706 512 706 521 699 521.5C682 521 666 526 652 535C647 537 643 534 646 531Z" />
          <Path d="M648 553C665 550 682 552 695 559C701 562 698 570 692 568C679 562 664 560 648 560.5C643 560 643 554 648 553Z" />
          <Path d="M341 590C315 586 288 589 264 600C257 604 262 612 268 609C290 600 314 598 341 598C347 598 347 591 341 590Z" />
          <Path d="M352 614C328 618 304 629 287 646C282 652 289 658 295 653C312 638 331 628 354 621C359 619 358 614 352 614Z" />
          <Path d="M488 524C488 516 503 513 514 513C522 513 524 518 522 523C520 529 516 533 512 535L513 543C524 552 535 554 545 551C549 549 551 546 553 543C555 540 559 542 558 547C558 550 555 552 553.5 553C554 570 552 588 548 602L480 600C473 588 469 578 466 569C462 567 459 565 459 561C460 558 463 557 467 560C476 565 486 565 495 561C502 557 507 551 509 544L507 536C497 535 488 530 488 524Z" />
        </G>
        <Path
          fill="#F2798D"
          d="M480 600C490 584 500 579.5 512 579.5C527 580 541 590 548 602C542 620 533 628 518 628C503 627 489 614 480 600Z"
        />
        <G fill="#58C211">
          <Ellipse cx={753} cy={564.5} rx={12.5} ry={15} rotation={14} origin="753, 564.5" />
          <Ellipse cx={788.5} cy={568.5} rx={13.3} ry={16} rotation={18} origin="788.5, 568.5" />
          <Ellipse cx={811} cy={595.7} rx={12} ry={14.2} rotation={18} origin="811, 595.7" />
          <Path d="M765 586.5C782 586.5 794 600 794 618C794 630 788 639 779 639C770 639 763 631 742 623C737 620 735 615 735 610C736 597 750 586.5 765 586.5Z" />
        </G>
        <G fill="#93EC2F">
          <Path d="M728.5 309.5L713 361A12 12 0 0 0 735 372L761 325C768 312 757 298 744 298C735 298 730 303 728.5 309.5Z" />
          <Path d="M795 348L751.5 386.5A11.7 11.7 0 0 0 765 405.5L814 377A17.3 17.3 0 0 0 795 348Z" />
          <Path d="M770 424L811 420A14.4 14.4 0 0 1 811 448.7L770 444A10.1 10.1 0 0 1 770 424Z" />
        </G>
      </Svg>
    </View>
  );
}

/** Studio-grade Dopify cat portrait for each maker, built on CatHead's smooth curves with a unique coat, accessory, and boop reaction. */
function TeamCatAvatar({
  variant,
  soft,
  size = 40,
  booped = false,
}: {
  variant: TeamCatVariant;
  soft: string;
  size?: number;
  booped?: boolean;
}) {
  const coat = variant === "shades" ? "#FAFAFC" : variant === "glasses" ? "#FAD598" : "#F3EEFF";
  const ear = variant === "shades" ? "#5AC611" : variant === "glasses" ? "#EA8358" : "#9B6BF2";
  const svgSize = Math.round(size * 0.95);

  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className={`items-center justify-center overflow-hidden ${soft}`}
    >
      <Svg width={svgSize} height={svgSize} viewBox="115 160 670 600" accessible={false}>
        {/* Slim studio headband sits cleanly behind the ears inside the frame for Dhiraj */}
        {variant === "headphones" ? (
          <Path
            d="M214 482C220 310 318 228 446 218C572 208 668 292 674 446"
            fill="none"
            stroke="#7C52E8"
            strokeWidth={24}
            strokeLinecap="round"
          />
        ) : null}

        {/* Dopify smooth cat head silhouette & inner ears */}
        <Path d={CAT_HEAD_SILHOUETTE} fill={coat} />
        <Path d={CAT_EAR_LEFT} fill={ear} />
        <Path d={CAT_EAR_RIGHT} fill={ear} />

        {/* Subtle tabby forehead stripes for Sushant */}
        {variant === "glasses" ? (
          <G stroke="#DE8F44" strokeWidth={20} strokeLinecap="round" opacity={0.85}>
            <Path d="M446 346L458 408" />
            <Path d="M398 364L414 414" />
            <Path d="M494 344L500 398" />
          </G>
        ) : null}

        {/* Delicate Dopify whiskers */}
        <G fill={PAW_OUTLINE}>
          <Path d="M646 531C658 521 678 512 698 511.5C706 512 706 521 699 521.5C682 521 666 526 652 535C647 537 643 534 646 531Z" />
          <Path d="M648 553C665 550 682 552 695 559C701 562 698 570 692 568C679 562 664 560 648 560.5C643 560 643 554 648 553Z" />
          <Path d="M341 590C315 586 288 589 264 600C257 604 262 612 268 609C290 600 314 598 341 598C347 598 347 591 341 590Z" />
          <Path d="M352 614C328 618 304 629 287 646C282 652 289 658 295 653C312 638 331 628 354 621C359 619 358 614 352 614Z" />
        </G>

        {/* Yashraj: sleek tapered wayfarer shades (slide down on boop to peek over them!) + green collar peek */}
        {variant === "shades" ? (
          <G>
            <Path d={CAT_EYE_LEFT} fill={PAW_OUTLINE} />
            <Ellipse cx={407.5} cy={504.5} rx={11} ry={13.5} fill="#FFFFFF" />
            <Path d={CAT_EYE_RIGHT} fill={PAW_OUTLINE} />
            <Ellipse cx={562.7} cy={466} rx={10} ry={13.5} fill="#FFFFFF" />
            <Path d={CAT_MOUTH_LAUGH} fill={PAW_OUTLINE} />
            <Path d={CAT_TONGUE} fill="#F2798D" />
            <G rotation={-11} origin="488, 503" translateY={booped ? 42 : 0}>
              <Path
                d="M316 468C316 452 332 444 384 444C436 444 452 452 452 468L444 516C440 536 418 546 384 546C350 546 328 536 324 516Z"
                fill="#182132"
                stroke={PAW_OUTLINE}
                strokeWidth={14}
                strokeLinejoin="round"
              />
              <Path
                d="M524 468C524 452 540 444 592 444C644 444 660 452 660 468L652 516C648 536 626 546 592 546C558 546 536 536 532 516Z"
                fill="#182132"
                stroke={PAW_OUTLINE}
                strokeWidth={14}
                strokeLinejoin="round"
              />
              <Path d="M452 472Q488 456 524 472" fill="none" stroke={PAW_OUTLINE} strokeWidth={16} />
              <Path
                d="M294 468L318 470M658 470L682 468"
                stroke={PAW_OUTLINE}
                strokeWidth={14}
                strokeLinecap="round"
              />
              <Path
                d="M348 522L394 470M376 524L408 488M556 522L602 470M584 524L616 488"
                stroke="#FFFFFF"
                strokeWidth={12}
                strokeLinecap="round"
                opacity={0.55}
              />
            </G>
            {booped ? (
              <G fill="#5AC611">
                <Path d="M710 280L720 306L746 316L720 326L710 352L700 326L674 316L700 306Z" />
                <Path d="M180 230L187 248L205 255L187 262L180 280L173 262L155 255L173 248Z" fill="#FBBF24" />
              </G>
            ) : null}
          </G>
        ) : null}

        {/* Sushant: warm ginger tabby with round coder glasses (happy blink + sparkles on boop!) */}
        {variant === "glasses" ? (
          <G>
            {booped ? (
              <G fill="none" stroke={PAW_OUTLINE} strokeWidth={20} strokeLinecap="round">
                <Path d="M338 546C348 498 412 486 436 528" />
                <Path d="M548 494C554 446 614 434 638 476" />
              </G>
            ) : (
              <G>
                <Path d={CAT_EYE_LEFT} fill={PAW_OUTLINE} />
                <Ellipse cx={407.5} cy={504.5} rx={11} ry={13.5} fill="#FFFFFF" />
                <Path d={CAT_EYE_RIGHT} fill={PAW_OUTLINE} />
                <Ellipse cx={562.7} cy={466} rx={10} ry={13.5} fill="#FFFFFF" />
              </G>
            )}
            {booped ? (
              <G fill="#F2798D" opacity={0.45}>
                <Ellipse cx={336} cy={592} rx={30} ry={18} />
                <Ellipse cx={622} cy={540} rx={30} ry={18} />
              </G>
            ) : null}
            <Path
              d="M488 524C488 516 503 513 514 513C522 513 524 518 522 523C520 529 516 534 509 536C498 535 488 530 488 524Z"
              fill={PAW_OUTLINE}
            />
            <Path
              d="M464 562C480 578 502 572 510 544C520 564 544 564 556 547"
              fill="none"
              stroke={PAW_OUTLINE}
              strokeWidth={14}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <G rotation={-11} origin="488, 500">
              <Circle
                cx={386}
                cy={502}
                r={76}
                fill="#FFFFFF"
                fillOpacity={0.22}
                stroke="#1E5B4F"
                strokeWidth={20}
              />
              <Circle
                cx={590}
                cy={502}
                r={76}
                fill="#FFFFFF"
                fillOpacity={0.22}
                stroke="#1E5B4F"
                strokeWidth={20}
              />
              <Path d="M462 502Q488 488 514 502" fill="none" stroke="#1E5B4F" strokeWidth={20} />
            </G>
            {booped ? (
              <G fill="#FBBF24">
                <Path d="M716 266L726 290L750 300L726 310L716 334L706 310L682 300L706 290Z" />
                <Path d="M186 244L192 260L208 266L192 272L186 288L180 272L164 266L180 260Z" fill="#2CB5A0" />
              </G>
            ) : null}
          </G>
        ) : null}

        {/* Dhiraj: lavender-cream cat with compact studio headphones & wink (vibes to music notes on boop!) */}
        {variant === "headphones" ? (
          <G>
            {booped ? (
              <G fill="none" stroke={PAW_OUTLINE} strokeWidth={22} strokeLinecap="round">
                <Path d="M336 548C346 498 414 486 438 530" />
                <Path d="M546 498C552 446 616 434 640 478" />
              </G>
            ) : (
              <G>
                <Path d={CAT_EYE_LEFT} fill={PAW_OUTLINE} />
                <Ellipse cx={407.5} cy={504.5} rx={11} ry={13.5} fill="#FFFFFF" />
                <Path
                  d="M546 498C552 446 616 434 640 478"
                  fill="none"
                  stroke={PAW_OUTLINE}
                  strokeWidth={22}
                  strokeLinecap="round"
                />
              </G>
            )}
            <Ellipse cx={336} cy={592} rx={30} ry={18} fill="#F2798D" opacity={booped ? 0.55 : 0.36} />
            <Ellipse cx={622} cy={540} rx={30} ry={18} fill="#F2798D" opacity={booped ? 0.55 : 0.36} />
            <Path d={CAT_MOUTH_LAUGH} fill={PAW_OUTLINE} />
            <Path d={CAT_TONGUE} fill="#F2798D" />
            <G rotation={-10} origin="207, 511">
              <Rect x={184} y={458} width={46} height={106} rx={23} fill="#7C52E8" />
              <Rect x={198} y={484} width={16} height={54} rx={8} fill="#FBBF24" />
            </G>
            <G rotation={-10} origin="683, 453">
              <Rect x={660} y={400} width={46} height={106} rx={23} fill="#7C52E8" />
              <Rect x={676} y={426} width={16} height={54} rx={8} fill="#FBBF24" />
            </G>
            {booped ? (
              <G>
                {/* Floating eighth notes when vibing */}
                <Path
                  d="M718 330V262L756 250V314"
                  fill="none"
                  stroke="#9B6BF2"
                  strokeWidth={12}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <Circle cx={706} cy={332} r={16} fill="#9B6BF2" />
                <Circle cx={744} cy={318} r={16} fill="#FBBF24" />
                <Path
                  d="M174 316V258L204 248"
                  fill="none"
                  stroke="#F2798D"
                  strokeWidth={12}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <Circle cx={162} cy={318} r={15} fill="#F2798D" />
              </G>
            ) : null}
          </G>
        ) : null}
      </Svg>
    </View>
  );
}

/** Interactive full-size image modal when tapping any maker's cat avatar: boop to play, switch cats, or open GitHub. */
function CatAvatarModal({
  member,
  onSelect,
  onClose,
}: {
  member: TeamMember | null;
  onSelect: (next: TeamMember) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [booped, setBooped] = useState(false);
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

  const handleBoop = () => {
    setBooped((prev) => !prev);
    bounce.set(
      withSequence(withTiming(1.09, { duration: 110 }), withSpring(1, { damping: 10, stiffness: 260 })),
    );
    wiggle.set(
      withSequence(
        withTiming(-7, { duration: 75 }),
        withTiming(7, { duration: 95 }),
        withSpring(0, { damping: 11, stiffness: 280 }),
      ),
    );
  };

  const handleSwitch = (next: TeamMember) => {
    setBooped(false);
    bounce.set(
      withSequence(withTiming(0.92, { duration: 80 }), withSpring(1, { damping: 12, stiffness: 260 })),
    );
    onSelect(next);
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-scrim px-6">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.close")}
          onPress={onClose}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        />

        <View className={`w-full max-w-[332px] items-center gap-4 p-5 ${CARD}`}>
          <View className="w-full flex-row items-center justify-between">
            <View className="w-12" />
            <Text className={`text-ink-soft ${TYPE.label}`}>{t("about.tapToPlay")}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.close")}
              onPress={onClose}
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
              <TeamCatAvatar variant={member.variant} soft={member.soft} size={200} booped={booped} />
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
            onPress={() => openUrl(`https://github.com/${member.handle.slice(1)}`)}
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

function GroupedCard({ children }: { children: ReactNode }) {
  return <View className={`overflow-hidden ${CARD}`}>{children}</View>;
}

/** Clean bare icon slot matching Profile's minimal rows (no heavy boxed squares). */
function RowIcon({ icon, color }: { icon: IconName; color: ColorName }) {
  return (
    <View className="w-8 items-center justify-center">
      <Icon name={icon} color={color} size={22} />
    </View>
  );
}

function AboutRow({
  first = false,
  leading,
  title,
  note,
  right,
  onPress,
}: {
  first?: boolean;
  leading: ReactNode;
  title: string;
  note?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
}) {
  const rowContent = (
    <>
      {leading}
      <View className="flex-1 gap-0.5">
        <Text className={`text-ink ${TYPE.title}`}>{title}</Text>
        {typeof note === "string" ? <Text className={`text-ink-soft ${TYPE.note}`}>{note}</Text> : note}
      </View>
      {right}
    </>
  );
  const rowClassName = `min-h-[60px] flex-row items-center gap-3 px-4 py-3 ${
    first ? "" : "border-t border-line"
  }`;

  return onPress ? (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={title}
      onPress={onPress}
      className={`${rowClassName} active:opacity-70`}
    >
      {rowContent}
    </Pressable>
  ) : (
    <View className={rowClassName}>{rowContent}</View>
  );
}

/** Greeting bubble that vanishes first (scrollY 0..44) before Kitty rises into the top spot. */
function GreetingBubble({
  greetingKey,
  scrollOffset,
}: {
  greetingKey: GreetingKey;
  scrollOffset: SharedValue<number>;
}) {
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const style = useAnimatedStyle(() => {
    "worklet";
    if (reducedMotion) {
      return { opacity: scrollOffset.get() > 20 ? 0 : 1 };
    }
    const progress = interpolate(scrollOffset.get(), [0, 44], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: 1 - progress,
      transform: [{ translateY: -progress * 16 }, { scale: 1 - progress * 0.04 }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", top: 44, left: 20, right: 20, zIndex: 10 }, style]}
      className="min-h-[96px] justify-end"
    >
      <SpeechBubble tail="50%">{t(greetingKey)}</SpeechBubble>
    </Animated.View>
  );
}

/** Kitty rises smoothly on the UI thread, opens her eyes in awe, stays pinned at the top, and sways with her pulling paws. */
function DockedPullKitty({
  pose,
  hops,
  scrollOffset,
  pullDir,
  activePull,
  onPet,
}: {
  pose: Pose;
  hops: number;
  scrollOffset: SharedValue<number>;
  pullDir: SharedValue<number>;
  activePull: SharedValue<number>;
  onPet: () => void;
}) {
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();

  const kittyStyle = useAnimatedStyle(() => {
    "worklet";
    const y = Math.max(0, scrollOffset.get());
    const clamped = Math.min(y, SHEET_TRAVEL);
    const dock = interpolate(clamped, [68, SHEET_TRAVEL], [0, 1], Extrapolation.CLAMP);
    const translateY = interpolate(clamped, [0, 68, SHEET_TRAVEL], [0, -92, -157], Extrapolation.CLAMP);
    const scale = interpolate(dock, [0, 1], [1, 0.68], Extrapolation.CLAMP);

    if (reducedMotion) {
      return { transform: [{ translateY }, { scale }] };
    }

    const act = activePull.get();
    const dir = pullDir.get();
    const gather = act * Math.max(0, dir);
    const release = act * Math.max(0, -dir);
    const stroke = Math.sin(y / 22);

    return {
      transform: [
        { translateY: translateY - Math.abs(stroke) * gather * 4 + release * 4 },
        { rotate: `${stroke * gather * 5}deg` },
        { scale },
      ],
    };
  });

  // Smooth crossfade from smiling resting eyes to wide-open awe eyes purely on the UI thread.
  const restingEyeStyle = useAnimatedStyle(() => {
    "worklet";
    return {
      opacity: interpolate(scrollOffset.get(), [14, 34], [1, 0], Extrapolation.CLAMP),
    };
  });
  const aweEyeStyle = useAnimatedStyle(() => {
    "worklet";
    return {
      opacity: interpolate(scrollOffset.get(), [14, 34], [0, 1], Extrapolation.CLAMP),
    };
  });

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[{ position: "absolute", top: KITTY_REST_TOP, left: 0, right: 0, zIndex: 15 }, kittyStyle]}
      className="items-center"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("about.tapCat")}
        onPress={onPet}
        className="items-center active:opacity-90"
      >
        <View>
          <Animated.View style={restingEyeStyle}>
            <Cat width={136} hops={hops} {...pose} />
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[{ position: "absolute", top: 0, left: 0 }, aweEyeStyle]}
          >
            <Cat width={136} hops={hops} arm="down" eyes="open" smile tilt={-2} />
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** Single paw driven by scroll distance + direction: alternating hand-over-hand gather on scroll down, open release on scroll up. */
function SinglePaw({
  side,
  scrollOffset,
  pullDir,
  activePull,
}: {
  side: -1 | 1;
  scrollOffset: SharedValue<number>;
  pullDir: SharedValue<number>;
  activePull: SharedValue<number>;
}) {
  const reducedMotion = useReducedMotion();

  const pawStyle = useAnimatedStyle(() => {
    "worklet";
    if (reducedMotion) {
      return {};
    }
    const y = Math.max(0, scrollOffset.get());
    const act = activePull.get();
    const dir = pullDir.get();
    const gather = act * Math.max(0, dir);
    const release = act * Math.max(0, -dir);

    const stroke = Math.sin(y / 22 + (side === -1 ? 0 : Math.PI));
    const gripUp = Math.max(0, stroke);
    const reachDown = Math.max(0, -stroke);

    const translateX =
      gather * (-side * gripUp * 6 + side * reachDown * 2.5) + release * (side * 12 + side * stroke * 2);
    const translateY = gather * (-gripUp * 10 + reachDown * 4.5) + release * (-11 + stroke * 2.5);
    const rotate = gather * (-side * gripUp * 18 + side * reachDown * 7) + release * (side * 24 + stroke * 4);
    const scale = 1 + gather * (gripUp * 0.1 - reachDown * 0.04) - release * 0.06;

    return {
      transform: [{ translateX }, { translateY }, { rotate: `${rotate}deg` }, { scale }],
    };
  });

  return (
    <Animated.View renderToHardwareTextureAndroid style={pawStyle}>
      <Svg width={40} height={26} viewBox="0 0 40 26">
        <G>
          <Rect
            x={3}
            y={3}
            width={34}
            height={20}
            rx={10}
            fill={PAW_FUR}
            stroke={PAW_OUTLINE}
            strokeWidth={2.4}
          />
          <Ellipse
            cx={side === -1 ? 14 : 11}
            cy={13}
            rx={side === -1 ? 3 : 2.6}
            ry={side === -1 ? 3.8 : 3.4}
            fill={PAW_PAD}
          />
          <Ellipse cx={side === -1 ? 22 : 18} cy={14.5} rx={3} ry={3.8} fill={PAW_PAD} />
          <Ellipse
            cx={side === -1 ? 29 : 26}
            cy={12.5}
            rx={side === -1 ? 2.6 : 3}
            ry={side === -1 ? 3.4 : 3.8}
            fill={PAW_PAD}
          />
        </G>
      </Svg>
    </Animated.View>
  );
}

/** Kitty's two paws ride the sheet rim up to DOCKED_TOP, gathering hand-over-hand on scroll down and opening outward on scroll up. */
function GripPaws({
  scrollOffset,
  pullDir,
  activePull,
}: {
  scrollOffset: SharedValue<number>;
  pullDir: SharedValue<number>;
  activePull: SharedValue<number>;
}) {
  const containerStyle = useAnimatedStyle(() => {
    "worklet";
    const clamped = Math.max(0, Math.min(scrollOffset.get(), SHEET_TRAVEL));
    const dock = interpolate(clamped, [68, SHEET_TRAVEL], [0, 1], Extrapolation.CLAMP);
    const scale = interpolate(dock, [0, 1], [1, 0.78], Extrapolation.CLAMP);
    return {
      transform: [{ translateY: -clamped }, { scale }],
    };
  });

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[
        { position: "absolute", top: DOCKED_TOP + SHEET_TRAVEL - 12, left: 0, right: 0, zIndex: 30 },
        containerStyle,
      ]}
      className="flex-row items-center justify-center gap-6"
    >
      <SinglePaw side={-1} scrollOffset={scrollOffset} pullDir={pullDir} activePull={activePull} />
      <SinglePaw side={1} scrollOffset={scrollOffset} pullDir={pullDir} activePull={activePull} />
    </Animated.View>
  );
}

/** Clean, understated header — no fake pill badges. */
function AppIdentity() {
  const { t } = useTranslation();
  return (
    <View className="items-center gap-1 pt-1">
      <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
        {APP_NAME}
      </Text>
      <Text className={`text-center text-ink-soft ${TYPE.body}`}>{t("about.tagline")}</Text>
    </View>
  );
}

/** Locked, earn, spend — the whole Dopify loop in three clean rows. */
function HowItWorksCard() {
  const { t } = useTranslation();

  return (
    <GroupedCard>
      {HOW_IT_WORKS_STEPS.map((step, index) => (
        <AboutRow
          key={step.titleKey}
          first={index === 0}
          leading={<RowIcon icon={step.icon} color={step.color} />}
          title={t(step.titleKey)}
          note={
            <View className="gap-1.5">
              <Text className={`text-ink-soft ${TYPE.note}`}>{t(step.noteKey)}</Text>
              {step.titleKey === "about.stepEarn" ? (
                <View className="flex-row flex-wrap gap-1.5">
                  {CURRENCIES.map((currency) => {
                    const coin = COINS[currency];
                    return (
                      <View
                        key={currency}
                        className={`flex-row items-center gap-1 rounded-full px-2 py-0.5 ${coin.soft}`}
                      >
                        <Icon name={coin.icon} size={12} color={coin.color} />
                        <Text className={`${coin.text} ${TYPE.label}`}>{t(`coins.${currency}`)}</Text>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          }
        />
      ))}
    </GroupedCard>
  );
}

/** Clean full-width promise card matching Profile's minimal typography with distinct semantic icon colors. */
function PrivacyPromiseCard() {
  const { t } = useTranslation();

  return (
    <GroupedCard>
      {PRIVACY_PROMISES.map((item, index) => (
        <AboutRow
          key={item.titleKey}
          first={index === 0}
          leading={<RowIcon icon={item.icon} color={item.color} />}
          title={t(item.titleKey)}
          note={t(item.noteKey)}
        />
      ))}
    </GroupedCard>
  );
}

/** About Dopify: UI-thread Kitty pull-up sheet, clean rows matching Profile, and quiet app version + copyright footer. */
export default function AboutScreen() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { bottom } = useSafeAreaInsets();
  const [greetingIndex, setGreetingIndex] = useState(0);
  const [hops, setHops] = useState(0);
  const [activeMember, setActiveMember] = useState<TeamMember | null>(null);

  const version = Constants.expoConfig?.version ?? nativeApplicationVersion;
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollOffset = useScrollOffset(scrollRef);
  const pullDir = useSharedValue(0);
  const activePull = useSharedValue(0);

  const currentGreeting = CAT_GREETINGS[greetingIndex] ?? CAT_GREETINGS[0];

  const nextGreeting = () => {
    setHops((count) => count + 1);
    setGreetingIndex((index) => (index + 1) % CAT_GREETINGS.length);
  };

  useAnimatedReaction(
    () => {
      "worklet";
      return scrollOffset.get();
    },
    (current, previous) => {
      "worklet";
      if (previous === null) {
        return;
      }
      const delta = current - previous;
      if (Math.abs(delta) < 0.25) {
        return;
      }
      const dir = delta > 0 ? 1 : -1;
      pullDir.set(
        withSequence(
          withTiming(dir, { duration: 110, easing: Easing.out(Easing.quad) }),
          withDelay(220, withTiming(0, SETTLE)),
        ),
      );
      activePull.set(
        withSequence(
          withTiming(1, { duration: 80, easing: Easing.out(Easing.quad) }),
          withDelay(180, withTiming(0, SETTLE)),
        ),
      );
    },
  );

  const dockedBorderStyle = useAnimatedStyle(() => {
    "worklet";
    return {
      opacity: interpolate(
        scrollOffset.get(),
        [SHEET_TRAVEL - 10, SHEET_TRAVEL],
        [0, 1],
        Extrapolation.CLAMP,
      ),
    };
  });

  return (
    <View className="flex-1 bg-canvas">
      <Scene />
      <SafeArea edges={["top"]} className="flex-1">
        <View className="flex-1">
          <View
            style={{ position: "absolute", top: 0, left: 20, zIndex: 40 }}
            className="h-14 justify-center"
          >
            <BackButton onPress={goBack} />
          </View>

          {currentGreeting ? (
            <>
              <GreetingBubble greetingKey={currentGreeting.key} scrollOffset={scrollOffset} />
              <DockedPullKitty
                pose={currentGreeting.pose}
                hops={hops}
                scrollOffset={scrollOffset}
                pullDir={pullDir}
                activePull={activePull}
                onPet={nextGreeting}
              />
            </>
          ) : null}

          <View
            style={{ marginTop: DOCKED_TOP, zIndex: 20 }}
            className="flex-1 overflow-hidden rounded-t-[32px]"
          >
            <Animated.ScrollView
              ref={scrollRef}
              overScrollMode="never"
              scrollEventThrottle={16}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ flexGrow: 1 }}
            >
              {/* Transparent spacer showing Kitty & sky at rest; tapping pets Kitty. */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("about.tapCat")}
                onPress={nextGreeting}
                style={{ height: SHEET_TRAVEL }}
              />

              <View
                className="flex-1 gap-7 rounded-t-[32px] border-t border-line bg-canvas px-5 pt-5"
                style={{ paddingBottom: bottom + 16 }}
              >
                <View className="h-1 w-10 self-center rounded-full bg-line-deep" />

                <Pop order={0}>
                  <AppIdentity />
                </Pop>

                <Rise order={1} className="gap-3">
                  <SectionTitle title={t("about.loopTitle")} />
                  <HowItWorksCard />
                </Rise>

                <Rise order={2} className="gap-3">
                  <SectionTitle title={t("about.promise")} />
                  <PrivacyPromiseCard />
                </Rise>

                <Rise order={3} className="gap-3">
                  <SectionTitle title={t("about.sarvam")}>
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={SARVAM_HOST}
                      hitSlop={10}
                      onPress={() => openUrl(SARVAM_URL)}
                      className="flex-row items-center gap-1 py-1 active:opacity-70"
                    >
                      <Text className={`text-mind ${TYPE.label}`}>{SARVAM_HOST}</Text>
                      <Icon name="arrow-up-right" size={14} color="mind" />
                    </Pressable>
                  </SectionTitle>
                  <GroupedCard>
                    {SARVAM_MODELS.map((model, index) => (
                      <AboutRow
                        key={model.name}
                        first={index === 0}
                        leading={<RowIcon icon={model.icon} color={model.color} />}
                        title={model.name}
                        note={t(model.key)}
                      />
                    ))}
                  </GroupedCard>
                </Rise>

                <Rise order={4} className="gap-3">
                  <SectionTitle title={t("about.team")} />
                  <GroupedCard>
                    {TEAM_MEMBERS.map((member, index) => (
                      <View
                        key={member.handle}
                        className={`min-h-[60px] flex-row items-center gap-2 pl-3 pr-4 py-2 ${
                          index === 0 ? "" : "border-t border-line"
                        }`}
                      >
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t("about.openAvatar", { name: member.name })}
                          onPress={() => setActiveMember(member)}
                          className="h-12 w-12 items-center justify-center rounded-full active:scale-95 active:opacity-85"
                        >
                          <TeamCatAvatar variant={member.variant} soft={member.soft} />
                        </Pressable>
                        <Pressable
                          accessibilityRole="link"
                          accessibilityLabel={member.name}
                          onPress={() => openUrl(`https://github.com/${member.handle.slice(1)}`)}
                          className="min-h-[48px] flex-1 flex-row items-center gap-3 active:opacity-70"
                        >
                          <View className="flex-1 gap-0.5">
                            <Text className={`text-ink ${TYPE.title}`}>{member.name}</Text>
                            <Text className={`text-ink-soft ${TYPE.note}`}>{member.handle}</Text>
                          </View>
                          <Icon name="arrow-up-right" size={18} color="ink-soft" />
                        </Pressable>
                      </View>
                    ))}
                  </GroupedCard>
                </Rise>

                <Rise order={5} className="gap-3">
                  <SectionTitle title={t("about.knowMore")} />
                  <GroupedCard>
                    {KNOW_MORE_LINKS.map((link, index) => (
                      <AboutRow
                        key={link.url}
                        first={index === 0}
                        leading={link.kind === "github" ? <GitHubLogo /> : <WebsiteLogo />}
                        title={t(link.titleKey)}
                        note={link.note}
                        right={<Icon name="arrow-up-right" size={18} color="ink-soft" />}
                        onPress={() => openUrl(link.url)}
                      />
                    ))}
                  </GroupedCard>
                </Rise>

                <View className="-mt-3 items-center gap-0.5">
                  <Text className={`text-center text-ink-soft opacity-80 ${TYPE.label}`}>
                    {t("about.madeIn")}
                  </Text>
                  <Text className={`text-center text-ink-soft opacity-60 ${TYPE.label}`}>
                    {version
                      ? `${APP_NAME} ${version} · ${t("about.allRights", { year: COPYRIGHT_YEAR })}`
                      : t("about.allRights", { year: COPYRIGHT_YEAR })}
                  </Text>
                </View>
              </View>
            </Animated.ScrollView>
          </View>

          {/* Crisp top edge once the sheet docks under Kitty's paws. */}
          <Animated.View
            pointerEvents="none"
            style={[
              { position: "absolute", top: DOCKED_TOP, left: 0, right: 0, height: 24, zIndex: 25 },
              dockedBorderStyle,
            ]}
            className="rounded-t-[32px] border-t border-line"
          />

          <GripPaws scrollOffset={scrollOffset} pullDir={pullDir} activePull={activePull} />
        </View>
      </SafeArea>

      <CatAvatarModal
        member={activeMember}
        onSelect={setActiveMember}
        onClose={() => setActiveMember(null)}
      />
    </View>
  );
}
