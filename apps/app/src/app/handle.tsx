import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Keyboard, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { confirmOwner, skipNextLock } from "@/app-lock";
import { FriendlyError, messageOf } from "@/me";
import { createAccount, isUsernameFree, savedUsername, signIn } from "@/mock/backend";
import { PasskeyHelpSheet, PasskeySheet } from "@/passkey-sheets";
import { useSession } from "@/session";
import { LogoTile, RoundButton, TYPE } from "@/setup";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";

const VALID = /^[a-z0-9_]{3,20}$/;
const TYPING_MS = 300;

const enter = async (token: string) => {
  skipNextLock();
  await useSession.getState().signIn(token);
};

const createWithFingerprint = async (username: string) => {
  if (!(await confirmOwner("Create your account"))) {
    throw new FriendlyError("Confirm it's you to create the account.");
  }
  const { token } = await createAccount(username);
  await enter(token);
};

const signInWithFingerprint = async () => {
  if (!(await confirmOwner("Sign in"))) {
    throw new FriendlyError("Confirm it's you to sign in.");
  }
  const session = await signIn();
  if (!session) {
    throw new FriendlyError("This phone has no account yet. Create one first.");
  }
  await enter(session.token);
};

const enterAsGuest = async () => {
  const { token } = await createAccount(`guest_${Math.floor(1000 + Math.random() * 9000)}`);
  await enter(token);
};

function HandleStatus({ username, free, failed }: { username: string; free?: boolean; failed: boolean }) {
  if (free) {
    return (
      <View className="flex-row items-center gap-1 rounded-full bg-good-soft px-3 py-1">
        <Icon name="badge-check" size={14} color="#15803D" />
        <Text className={`text-good ${TYPE.label}`}>Username available</Text>
      </View>
    );
  }
  const problem = free === false ? "Username taken" : failed ? "Couldn't check. Try again." : undefined;
  if (problem !== undefined) {
    return (
      <View className="flex-row items-center gap-1 rounded-full bg-bad/10 px-3 py-1">
        <Icon name="circle-alert" size={14} color="#DC2626" />
        <Text className={`text-bad ${TYPE.label}`}>{problem}</Text>
      </View>
    );
  }
  return (
    <View className="rounded-full bg-sand px-3 py-1">
      <Text className={`text-ink-soft ${TYPE.label}`}>
        {VALID.test(username) ? "Checking" : "3 to 20 letters, numbers or _"}
      </Text>
    </View>
  );
}

export default function HandleScreen() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [sheet, setSheet] = useState<"create" | "signIn" | "help">();
  const [notice, setNotice] = useState<string>();
  const valid = VALID.test(username);
  const check = useQuery({
    queryKey: ["username", username],
    queryFn: async ({ signal }) => {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, TYPING_MS);
      });
      signal.throwIfAborted();
      return isUsernameFree(username);
    },
    enabled: valid,
    gcTime: 0,
  });
  const create = useMutation({ mutationFn: () => createWithFingerprint(username) });
  const resume = useMutation({ mutationFn: signInWithFingerprint });
  const guest = useMutation({ mutationFn: enterAsGuest });
  const verify = sheet === "signIn" ? resume : create;
  const free = valid ? check.data : undefined;

  const open = (next: "create" | "signIn" | "help") => {
    Keyboard.dismiss();
    setNotice(undefined);
    create.reset();
    resume.reset();
    guest.reset();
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
              {free ? (
                <View className="absolute right-4" pointerEvents="none">
                  <Icon name="circle-check" size={22} color="#15803D" />
                </View>
              ) : null}
            </View>
            <View
              className="flex-row flex-wrap items-center justify-between gap-2 pt-1"
              accessibilityLiveRegion="polite"
            >
              <HandleStatus username={username} free={free} failed={valid && check.isError} />
              <Text className={`text-ink-soft ${TYPE.note}`}>Secured by Passkey</Text>
            </View>
          </View>
        </View>

        <View className="gap-3 pb-3">
          {notice === undefined ? null : <ErrorText>{notice}</ErrorText>}
          <Button
            title="Create account"
            icon="fingerprint-pattern"
            disabled={free !== true}
            onPress={() => open("create")}
          />
          <Button
            title="Sign in with Passkey"
            icon="fingerprint-pattern"
            kind="secondary"
            onPress={() => {
              if (savedUsername() === undefined) {
                setNotice("This phone has no account yet. Create one first.");
              } else {
                open("signIn");
              }
            }}
          />
        </View>
      </KeyboardAwareScrollView>

      {sheet === "create" || sheet === "signIn" ? (
        <PasskeySheet
          username={sheet === "signIn" ? (savedUsername() ?? "") : username}
          busy={verify.isPending}
          error={verify.isError ? messageOf(verify.error) : undefined}
          onVerify={() => verify.mutate()}
          onOtherWay={() => open("help")}
          onClose={close}
        />
      ) : null}
      {sheet === "help" ? (
        <PasskeyHelpSheet
          busy={guest.isPending}
          error={guest.isError ? messageOf(guest.error) : undefined}
          onGuest={() => guest.mutate()}
          onClose={close}
        />
      ) : null}
    </SafeArea>
  );
}
