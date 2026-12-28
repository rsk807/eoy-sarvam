import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, Keyboard, Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import { useAnimatedStyle, useDerivedValue, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CAT_RATIO, Cat } from "@/cat";
import type { Pose } from "@/cat";
import { RoundButton, TYPE } from "@/design";
import { LoginHelp } from "@/login-help";
import { messageOf } from "@/me";
import { MotionView, Pop } from "@/motion";
import { UsernameTakenError, useSignIn, useSignUp } from "@/passkeys";
import { Scene } from "@/scene";
import { SpeechBubble } from "@/speech-bubble";
import { TouchTarget } from "@/touch-target";
import { Button, Icon } from "@/ui";
import { USERNAME_INPUT_LENGTH, cleanUsername, isUsername, randomUsername } from "@/username";

const HEADER = 76;
const GAP = 18;
const SAD: Pose = { smile: false, arm: "down", tilt: 6 };

/** The cat stands on the panel and says something. It gets smaller when the keyboard needs the room. */
function CatStage({
  words,
  pose,
  hops,
  children: panel,
}: {
  words: string;
  pose: Pose;
  hops: number;
  children: ReactNode;
}) {
  const screen = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const { height, progress } = useReanimatedKeyboardAnimation();
  const [panelHeight, setPanelHeight] = useState(0);
  const [bubbleHeight, setBubbleHeight] = useState(0);
  // As large as on the welcome screen, so it seems to stay where it is.
  const width = Math.min(screen.width * 0.82, (screen.height * 0.38) / CAT_RATIO);
  const catHeight = width * CAT_RATIO;
  const room = screen.height - top - HEADER - bubbleHeight - 2 * GAP - panelHeight;

  /** How far the keyboard pushes everything up. The panel already keeps clear of the bar at the bottom. */
  const lift = useDerivedValue(() => height.get() + bottom * progress.get());
  const size = useDerivedValue(() => Math.min(1, Math.max(0.001, (room + lift.get()) / catHeight)));
  const lifted = useAnimatedStyle(() => ({ transform: [{ translateY: lift.get() }] }));
  const catStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: lift.get() }, { scale: size.get() }],
  }));
  const bubbleStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: lift.get() + catHeight * (1 - size.get()) }],
  }));
  return (
    <>
      <MotionView
        pointerEvents="none"
        className="absolute inset-x-6"
        style={[{ bottom: panelHeight + catHeight + GAP }, bubbleStyle]}
        onLayout={({ nativeEvent }) => setBubbleHeight(nativeEvent.layout.height)}
      >
        <SpeechBubble>{words}</SpeechBubble>
      </MotionView>
      <MotionView
        className="absolute inset-x-0 items-center"
        style={[{ bottom: panelHeight, transformOrigin: "bottom" }, catStyle]}
      >
        <Cat width={width} hops={hops} {...pose} />
      </MotionView>
      <MotionView
        className="absolute inset-x-0 bottom-0 rounded-t-[28px] bg-card px-5 pt-6"
        style={[{ paddingBottom: bottom + 20 }, lifted]}
        onLayout={({ nativeEvent }) => setPanelHeight(nativeEvent.layout.height)}
      >
        {panel}
      </MotionView>
    </>
  );
}

function Dice({ onRoll }: { onRoll: () => void }) {
  const { t } = useTranslation();
  const turns = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turns.get() * 360}deg` }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("start.suggest")}
      onPress={() => {
        turns.set(withSpring(Math.round(turns.get()) + 1, { duration: 600, dampingRatio: 0.6 }));
        onRoll();
      }}
      className="h-[52px] w-[52px] items-center justify-center rounded-full bg-card active:opacity-70"
    >
      <MotionView style={style}>
        <Icon name="dices" />
      </MotionView>
    </Pressable>
  );
}

type Step = "name" | "create" | "signIn";

/** The cat asks for a name and then for the finger. Whoever has an account goes to the finger right away. */
export default function HandleScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [step, setStep] = useState<Step>("name");
  const [username, setUsername] = useState("");
  const [hops, setHops] = useState(0);
  const [helping, setHelping] = useState(false);
  const signUp = useSignUp();
  const signIn = useSignIn();
  const verify = step === "create" ? signUp : signIn;
  // After it worked, the next screen takes a moment to open.
  const busy = verify.isPending || verify.isSuccess;
  const valid = isUsername(username);
  const taken = signUp.error instanceof UsernameTakenError && signUp.variables === username;

  const hop = () => setHops((count) => count + 1);
  const rename = (next: string) => {
    if (isUsername(next) && !valid) {
      hop();
    }
    setUsername(next);
  };
  const goTo = (next: Step) => {
    Keyboard.dismiss();
    signIn.reset();
    // The name step still shows which name was taken.
    if (next !== "name") {
      signUp.reset();
    }
    setStep(next);
    hop();
  };
  const create = () =>
    signUp.mutate(username, {
      // The API only says that a name is taken once an account is made.
      onError: (error) => {
        if (error instanceof UsernameTakenError) {
          goTo("name");
        }
      },
    });
  const openAccount = () => {
    goTo("signIn");
    signIn.mutate();
  };

  useEffect(() => {
    if (step === "name") {
      return undefined;
    }
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setStep("name");
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  const scene = (): { words: string; pose: Pose } => {
    if (step === "name") {
      if (taken) {
        return { words: t("start.nameTaken"), pose: SAD };
      }
      return valid
        ? { words: t("start.nameNice"), pose: { eyes: "happy" } }
        : { words: t("start.askName"), pose: { tilt: username ? 4 : -5 } };
    }
    if (verify.isError) {
      return { words: messageOf(verify.error, t), pose: SAD };
    }
    if (step === "signIn") {
      return { words: t("start.welcomeBack"), pose: { eyes: "happy", arm: "wave" } };
    }
    return busy
      ? { words: t("start.notLooking"), pose: { eyes: "asleep", arm: "down", tilt: -8 } }
      : { words: t("start.pawFinger"), pose: { arm: "stop" } };
  };
  const { words, pose } = scene();
  const { top } = useSafeAreaInsets();

  return (
    <View className="flex-1 overflow-hidden bg-canvas">
      <Scene />
      <CatStage words={words} pose={pose} hops={hops}>
        <Pop key={step}>
          {step === "name" ? (
            <View className="gap-4">
              <View className="gap-2">
                <View className="min-h-[68px] flex-row items-center gap-2 rounded-[34px] bg-sand pl-6 pr-2">
                  <TextInput
                    autoFocus
                    value={username ? `@${username}` : ""}
                    onChangeText={(text) => rename(cleanUsername(text))}
                    onSubmitEditing={() => (valid && !taken ? goTo("create") : undefined)}
                    submitBehavior="submit"
                    placeholder={t("start.handleExample")}
                    placeholderTextColorClassName="accent-ink-soft"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    maxLength={USERNAME_INPUT_LENGTH}
                    accessibilityLabel={t("start.username")}
                    className="flex-1 py-3 font-headline text-[24px] text-ink"
                  />
                  <Dice
                    onRoll={() => {
                      setUsername(randomUsername());
                      hop();
                    }}
                  />
                </View>
                <Text
                  accessibilityLiveRegion="polite"
                  className={`text-center ${taken ? "text-bad" : "text-ink-soft"} ${TYPE.note}`}
                >
                  {t(taken ? "passkeys.usernameTaken" : valid ? "start.handleNote" : "start.handleRules")}
                </Text>
              </View>
              <Button title={t("start.thatsMe")} disabled={!valid || taken} onPress={() => goTo("create")} />
            </View>
          ) : (
            <View className="items-center gap-3">
              {step === "create" ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("start.changeName", { name: username })}
                  disabled={busy}
                  onPress={() => goTo("name")}
                  className="min-h-[48px] flex-row items-center gap-2 rounded-full bg-sand px-5 active:opacity-70"
                >
                  <Text className={`text-ink ${TYPE.title}`}>{`@${username}`}</Text>
                  <Icon name="pencil" size={16} color="ink-soft" />
                </Pressable>
              ) : null}
              <TouchTarget
                label={t(step === "create" ? "start.touchCreate" : "start.touchSignIn")}
                busy={busy}
                onPress={step === "create" ? create : () => signIn.mutate()}
              />
              <Text className={`text-center text-ink-soft ${TYPE.note}`}>{t("passkeys.privateNote")}</Text>
              {step === "signIn" ? (
                <Button
                  title={t("start.newHere")}
                  kind="quiet"
                  disabled={busy}
                  onPress={() => goTo("name")}
                />
              ) : null}
            </View>
          )}
        </Pop>
      </CatStage>

      <View className="absolute inset-x-5 flex-row items-center justify-between" style={{ top: top + 12 }}>
        <RoundButton
          icon="chevron-left"
          label={t("common.back")}
          onPress={() => {
            if (step !== "name") {
              goTo("name");
            } else if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/welcome");
            }
          }}
        />
        {step === "name" ? (
          <Button title={t("start.haveAccount")} kind="secondary" onPress={openAccount} />
        ) : (
          <RoundButton icon="circle-question-mark" label={t("start.help")} onPress={() => setHelping(true)} />
        )}
      </View>

      {helping ? (
        <LoginHelp
          onOtherPhone={() => {
            setHelping(false);
            openAccount();
          }}
          onClose={() => setHelping(false)}
        />
      ) : null}
    </View>
  );
}
