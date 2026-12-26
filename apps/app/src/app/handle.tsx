import { useRouter } from "expo-router";
import { useState } from "react";
import { Keyboard, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { useAnimatedProps } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { useColor } from "@/colors";
import { RoundButton, TYPE } from "@/design";
import { messageOf } from "@/me";
import { useGrow } from "@/motion";
import { PasskeyHelpSheet, PasskeySheet } from "@/passkey-sheets";
import { useSignIn, useSignUp } from "@/passkeys";
import { Button, SafeArea } from "@/ui";
import { USERNAME_INPUT_LENGTH, cleanUsername, isUsername } from "@/username";

const TICK_LENGTH = 24;
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Draws itself when the handle can be used. */
function Tick({ shown }: { shown: boolean }) {
  const drawn = useGrow(shown ? 1 : 0, { duration: 350 });
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: TICK_LENGTH * (1 - drawn.get()),
    // A round line end still shows as a dot when nothing is drawn.
    strokeOpacity: drawn.get() > 0 ? 1 : 0,
  }));
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <AnimatedPath
        d="M20 6 9 17l-5-5"
        stroke={useColor("good")}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={TICK_LENGTH}
        animatedProps={animatedProps}
      />
    </Svg>
  );
}

export default function HandleScreen() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [sheet, setSheet] = useState<"create" | "signIn" | "help">();
  const valid = isUsername(username);
  const signUp = useSignUp();
  const signIn = useSignIn();
  const verify = sheet === "create" ? signUp : signIn;

  const open = (next: "create" | "signIn" | "help") => {
    Keyboard.dismiss();
    signUp.reset();
    signIn.reset();
    setSheet(next);
  };
  const close = () => setSheet(undefined);

  return (
    <SafeArea className="flex-1 bg-canvas">
      <KeyboardAwareScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "space-between",
          paddingHorizontal: 20,
          paddingVertical: 24,
        }}
        keyboardShouldPersistTaps="handled"
        bottomOffset={64}
      >
        <View className="flex-row items-center justify-between pt-2">
          <RoundButton
            icon="x"
            label="Close"
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/welcome"))}
          />
          <RoundButton icon="circle-question-mark" label="Help" onPress={() => open("help")} />
        </View>

        <View className="flex-1 gap-6 pt-14">
          <View className="gap-1">
            <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
              Pick your handle
            </Text>
            <Text className={`text-ink-soft ${TYPE.body}`}>Your name on streaks and ranks</Text>
          </View>
          <View className="gap-2">
            <View className="justify-center">
              <TextInput
                value={username ? `@${username}` : ""}
                onChangeText={(text) => setUsername(cleanUsername(text))}
                placeholder="@your_handle"
                placeholderTextColorClassName="accent-ink-soft"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                maxLength={USERNAME_INPUT_LENGTH}
                accessibilityLabel="Username"
                className="min-h-[56px] rounded-2xl border border-line-deep bg-card py-3 pl-4 pr-12 font-body text-[17px] text-ink focus:border-mind"
              />
              <View className="absolute right-4" pointerEvents="none">
                <Tick shown={valid} />
              </View>
            </View>
            {/* The API only says that a name is taken once an account is made, so that shows up in the passkey sheet. */}
            <Text accessibilityLiveRegion="polite" className={`text-ink-soft ${TYPE.note}`}>
              {valid ? "Looks good" : "3 to 20 letters, numbers or _"}
            </Text>
          </View>
        </View>

        <View className="gap-2 pt-6">
          <Button
            title="Create account"
            icon="fingerprint-pattern"
            disabled={!valid}
            onPress={() => open("create")}
          />
          <Button title="Sign in with passkey" kind="secondary" onPress={() => open("signIn")} />
        </View>
      </KeyboardAwareScrollView>

      {sheet === "create" || sheet === "signIn" ? (
        <PasskeySheet
          username={sheet === "create" ? username : undefined}
          busy={verify.isPending}
          error={verify.isError ? messageOf(verify.error) : undefined}
          onVerify={() => (sheet === "create" ? signUp.mutate(username) : signIn.mutate())}
          onOtherWay={() => open("help")}
          onClose={close}
        />
      ) : null}
      {sheet === "help" ? (
        <PasskeyHelpSheet
          busy={signIn.isPending}
          error={signIn.isError ? messageOf(signIn.error) : undefined}
          onOtherDevice={() => signIn.mutate()}
          onClose={close}
        />
      ) : null}
    </SafeArea>
  );
}
