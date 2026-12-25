import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { api } from "@/api";
import { confirmOwner, skipNextLock } from "@/app-lock";
import { FriendlyError, messageOf } from "@/me";
import { useSession } from "@/session";
import { Button, ErrorText, Heading, Logo, SafeArea } from "@/ui";

const VALID = /^[a-z0-9_]{3,20}$/;

const STEPS = [
  "Instagram, YouTube and Snapchat stay blocked",
  "Real-world tasks earn you minutes",
  "While your AI agent works, minutes cost double",
];

export default function WelcomeScreen() {
  const [username, setUsername] = useState("");
  const signUp = useMutation({
    mutationFn: async () => {
      if (!(await confirmOwner("Create your account"))) {
        throw new FriendlyError("Confirm it's you to create the account.");
      }
      const response = await api.accounts.$post({ json: { username } });
      if (response.status === 409) {
        throw new FriendlyError("That username is taken. Try another one.");
      }
      if (response.status !== 201) {
        throw new Error(`/accounts: ${response.status}`);
      }
      const { token } = await response.json();
      skipNextLock();
      await useSession.getState().signIn(token);
    },
  });

  return (
    <SafeArea className="flex-1 bg-canvas">
      <KeyboardAwareScrollView
        contentContainerStyle={{ flexGrow: 1, padding: 24, gap: 24 }}
        keyboardShouldPersistTaps="handled"
        bottomOffset={96}
      >
        <View className="flex-1 justify-center gap-6">
          <Logo size={64} />
          <View className="gap-2">
            <Heading>Your AI builds.{"\n"}You stay off the reels.</Heading>
          </View>
          <View className="gap-3">
            {STEPS.map((step, index) => (
              <View key={step} className="flex-row items-center gap-3">
                <View className="h-7 w-7 items-center justify-center rounded-full bg-sand">
                  <Text className="font-code text-xs text-ink">{index + 1}</Text>
                </View>
                <Text className="flex-1 font-body text-base text-ink-soft">{step}</Text>
              </View>
            ))}
          </View>
          <View className="gap-2">
            <Text className="font-strong text-sm text-ink-soft">Pick a username</Text>
            <TextInput
              value={username}
              onChangeText={(text) => setUsername(text.toLowerCase().trim())}
              placeholder="arjun_dev"
              placeholderTextColor="#9AA0AC"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              maxLength={20}
              accessibilityLabel="Username"
              className="h-14 rounded-2xl border-2 border-ink bg-card px-4 font-strong text-base text-ink"
            />
            <Text className="font-body text-xs text-ink-soft">
              3 to 20 letters, numbers or underscores. This account lives on this phone.
            </Text>
          </View>
        </View>
        <View className="gap-3">
          {signUp.isError ? <ErrorText>{messageOf(signUp.error)}</ErrorText> : null}
          <Button
            title="Create account"
            icon="fingerprint"
            disabled={!VALID.test(username)}
            busy={signUp.isPending}
            onPress={() => signUp.mutate()}
          />
        </View>
      </KeyboardAwareScrollView>
    </SafeArea>
  );
}
