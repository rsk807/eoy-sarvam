import { useRouter } from "expo-router";
import { useState } from "react";
import { Keyboard, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { LogoTile, RoundButton, TYPE } from "@/design";
import { messageOf } from "@/me";
import { PasskeyHelpSheet, PasskeySheet } from "@/passkey-sheets";
import { useSignIn, useSignUp } from "@/passkeys";
import { Button, Icon, SafeArea } from "@/ui";

const VALID = /^[a-z0-9_]{3,20}$/;

/** The API only says that a name is taken once an account is made, so that shows up in the passkey sheet. */
function HandleStatus({ valid }: { valid: boolean }) {
  return valid ? (
    <View className="flex-row items-center gap-1 rounded-full bg-good-soft px-3 py-1">
      <Icon name="badge-check" size={14} color="#15803D" />
      <Text className={`text-good ${TYPE.label}`}>Username looks good</Text>
    </View>
  ) : (
    <View className="rounded-full bg-sand px-3 py-1">
      <Text className={`text-ink-soft ${TYPE.label}`}>3 to 20 letters, numbers or _</Text>
    </View>
  );
}

export default function HandleScreen() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [sheet, setSheet] = useState<"create" | "signIn" | "help">();
  const valid = VALID.test(username);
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

        <View className="gap-5 py-6">
          <View className="gap-2">
            <View className="mb-1 flex-row">
              <LogoTile size={52} radius={16} />
            </View>
            <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
              Pick your handle
            </Text>
            <Text className={`text-ink-soft ${TYPE.body}`}>
              Your unique username for streaks, laptop pairing, and the global leaderboard.
            </Text>
          </View>
          <View className="gap-2">
            <Text className={`text-ink-soft ${TYPE.label}`}>Username</Text>
            <View className="justify-center">
              <TextInput
                value={username ? `@${username}` : ""}
                onChangeText={(text) => setUsername(text.toLowerCase().replaceAll(/[@\s]/g, ""))}
                placeholder="@your_handle"
                placeholderTextColor="#5A6070"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                maxLength={21}
                accessibilityLabel="Username"
                className="min-h-[56px] rounded-[20px] border-2 border-ink bg-card py-3 pl-4 pr-12 font-title text-[16px] text-ink focus:border-mind"
              />
              {valid ? (
                <View className="absolute right-4" pointerEvents="none">
                  <Icon name="circle-check" size={22} color="#15803D" />
                </View>
              ) : null}
            </View>
            <View
              className="flex-row flex-wrap items-center justify-between gap-2 pt-1"
              accessibilityLiveRegion="polite"
            >
              <HandleStatus valid={valid} />
              <Text className={`text-ink-soft ${TYPE.note}`}>Secured by Passkey</Text>
            </View>
          </View>
        </View>

        <View className="gap-3 pb-3">
          <Button
            title="Create account"
            icon="fingerprint-pattern"
            disabled={!valid}
            onPress={() => open("create")}
          />
          <Button
            title="Sign in with Passkey"
            icon="fingerprint-pattern"
            kind="secondary"
            onPress={() => open("signIn")}
          />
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
