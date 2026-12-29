import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { LayoutChangeEvent } from "react-native";
import Animated, {
  Easing,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  CurtainCatStage,
  CurtainPaws,
  CurtainTopHem,
  DockedCurtainRoller,
  GreetingBubble,
} from "@/about/cat-curtain";
import { CAT_GREETINGS } from "@/about/data";
import type { TeamMember } from "@/about/data";
import {
  CURTAIN_TRAVEL,
  DEFAULT_SECTION_STOPS,
  DOCKED_TOP,
  SECTION_COUNT,
  computeSectionStops,
} from "@/about/motion";
import {
  AboutFooter,
  AppIdentity,
  HowItWorksSection,
  KnowMoreSection,
  PrivacyPromiseSection,
  SarvamSection,
  TeamSection,
} from "@/about/sections";
import { CatAvatarModal } from "@/about/team-avatars";
import { BackButton, useGoBack } from "@/design";
import { Pop, Rise } from "@/motion";
import { Scene } from "@/scene";
import { SafeArea } from "@/ui";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** About Dopify: UI-thread cat curtain pull/roll-down sheet, escalating section expressions, and modular info cards. */
export default function AboutScreen() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { bottom } = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const [greetingIndex, setGreetingIndex] = useState(0);
  const [hops, setHops] = useState(0);
  const [activeMember, setActiveMember] = useState<TeamMember | null>(null);

  const scrollY = useSharedValue(0);
  const lastScrollY = useSharedValue(0);
  const pullDir = useSharedValue(0);
  const pullEnergy = useSharedValue(0);
  const mountRoll = useSharedValue(reducedMotion ? 0 : 1);
  const sectionStops = useSharedValue<ReadonlyArray<number>>(DEFAULT_SECTION_STOPS);

  const layoutRef = useRef<{
    sectionYs: Array<number | undefined>;
    viewport: number;
    content: number;
  }>({
    sectionYs: Array.from<number | undefined>({ length: SECTION_COUNT }).fill(undefined),
    viewport: 0,
    content: 0,
  });

  useEffect(() => {
    if (reducedMotion) {
      mountRoll.set(0);
      return;
    }
    mountRoll.set(withSpring(0, { duration: 480, dampingRatio: 0.84 }));
  }, [mountRoll, reducedMotion]);

  const recomputeStops = () => {
    const { sectionYs, viewport, content } = layoutRef.current;
    sectionStops.set(computeSectionStops(sectionYs, viewport, content, CURTAIN_TRAVEL));
  };

  const onSectionLayout = (index: number) => (event: LayoutChangeEvent) => {
    layoutRef.current.sectionYs[index] = CURTAIN_TRAVEL + event.nativeEvent.layout.y;
    recomputeStops();
  };

  const scrollHandler = useAnimatedScrollHandler({
    onBeginDrag: () => {
      pullEnergy.set(withTiming(1, { duration: 100, easing: EASE_OUT }));
    },
    onScroll: (event) => {
      const y = Math.max(0, event.contentOffset.y);
      const delta = y - lastScrollY.get();
      scrollY.set(y);
      lastScrollY.set(y);

      if (Math.abs(delta) > 0.35) {
        const target = delta > 0 ? 1 : -1;
        const blended = pullDir.get() * 0.72 + target * 0.28;
        pullDir.set(Math.max(-1, Math.min(1, blended)));
      }
    },
    onEndDrag: () => {
      // Short delay lets onMomentumBegin override smoothly when the user flicks,
      // while guaranteeing paws always settle cleanly after a gentle drag.
      pullEnergy.set(withDelay(80, withTiming(0, { duration: 260, easing: EASE_OUT })));
      pullDir.set(withDelay(80, withTiming(0, { duration: 260, easing: EASE_OUT })));
    },
    onMomentumBegin: () => {
      pullEnergy.set(withTiming(1, { duration: 80, easing: EASE_OUT }));
    },
    onMomentumEnd: () => {
      pullEnergy.set(withTiming(0, { duration: 260, easing: EASE_OUT }));
      pullDir.set(withTiming(0, { duration: 260, easing: EASE_OUT }));
    },
  });

  const curtainRollStyle = useAnimatedStyle(() => {
    "worklet";
    if (reducedMotion) {
      return {};
    }
    return {
      transform: [{ translateY: -mountRoll.get() * 40 }],
    };
  });

  const currentGreeting = CAT_GREETINGS[greetingIndex] ?? CAT_GREETINGS[0];

  const nextGreeting = () => {
    setHops((count) => count + 1);
    setGreetingIndex((index) => (index + 1) % CAT_GREETINGS.length);
  };

  return (
    <View className="flex-1 bg-canvas">
      <Scene />
      <SafeArea edges={["top"]} className="flex-1">
        <View className="flex-1">
          <View
            style={{ position: "absolute", top: 0, left: 20, zIndex: 50 }}
            className="h-14 justify-center"
          >
            <BackButton onPress={goBack} />
          </View>

          {currentGreeting ? (
            <>
              <GreetingBubble greetingKey={currentGreeting.key} scrollY={scrollY} />
              <CurtainCatStage
                restingEyes={currentGreeting.eyes}
                restingTilt={currentGreeting.tilt}
                hops={hops}
                scrollY={scrollY}
                mountRoll={mountRoll}
                pullDir={pullDir}
                pullEnergy={pullEnergy}
                sectionStops={sectionStops}
                onPet={nextGreeting}
              />
            </>
          ) : null}

          <Animated.View
            style={[{ marginTop: DOCKED_TOP, zIndex: 20 }, curtainRollStyle]}
            className="flex-1 overflow-hidden rounded-t-[30px]"
          >
            <Animated.ScrollView
              onScroll={scrollHandler}
              onLayout={(event) => {
                layoutRef.current.viewport = event.nativeEvent.layout.height;
                recomputeStops();
              }}
              onContentSizeChange={(_, height) => {
                layoutRef.current.content = height;
                recomputeStops();
              }}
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
                style={{ height: CURTAIN_TRAVEL }}
              />

              <View
                className="flex-1 gap-7 rounded-t-[30px] border-t border-line bg-canvas px-5 pt-5"
                style={{ paddingBottom: bottom + 20 }}
              >
                <CurtainTopHem scrollY={scrollY} />

                <Pop order={0}>
                  <AppIdentity />
                </Pop>

                <View onLayout={onSectionLayout(0)}>
                  <Rise order={1}>
                    <HowItWorksSection />
                  </Rise>
                </View>

                <View onLayout={onSectionLayout(1)}>
                  <Rise order={2}>
                    <PrivacyPromiseSection />
                  </Rise>
                </View>

                <View onLayout={onSectionLayout(2)}>
                  <Rise order={3}>
                    <SarvamSection />
                  </Rise>
                </View>

                <View onLayout={onSectionLayout(3)}>
                  <Rise order={4}>
                    <TeamSection onSelectMember={setActiveMember} />
                  </Rise>
                </View>

                <View onLayout={onSectionLayout(4)}>
                  <Rise order={5}>
                    <KnowMoreSection />
                  </Rise>
                </View>

                <AboutFooter />
              </View>
            </Animated.ScrollView>
          </Animated.View>

          <DockedCurtainRoller scrollY={scrollY} />
          <CurtainPaws scrollY={scrollY} mountRoll={mountRoll} pullDir={pullDir} pullEnergy={pullEnergy} />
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
