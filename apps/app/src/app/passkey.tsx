import { useLocalSearchParams, useRouter } from "expo-router";
import { Text, View } from "react-native";

import { messageOf } from "@/me";
import { useSignIn, useSignUp } from "@/passkeys";
import { Button, ErrorText, Heading, SafeArea } from "@/ui";

/** Placeholder until the designed screen is ready. With a username it signs up, without one it signs in. */
export default function PasskeyScreen() {
  const router = useRouter();
  const { username } = useLocalSearchParams<{ username?: string }>();
  const signUp = useSignUp();
  const signIn = useSignIn();
  const { error, isPending } = username ? signUp : signIn;

  return (
    <SafeArea className="flex-1 justify-between bg-canvas p-6">
      <View className="flex-1 justify-center gap-2">
        <Heading>{username ? "Create a passkey" : "Use your passkey"}</Heading>
        <Text className="font-body text-base text-ink-soft">
          {username ? `Your fingerprint or screen lock will open @${username}.` : "Sign in to your account."}
        </Text>
      </View>
      <View className="gap-3">
        {error ? <ErrorText>{messageOf(error)}</ErrorText> : null}
        <Button
          title={username ? "Create passkey" : "Sign in"}
          icon="fingerprint"
          busy={isPending}
          onPress={() => (username ? signUp.mutate(username) : signIn.mutate())}
        />
        <Button title="Back" kind="quiet" disabled={isPending} onPress={() => router.back()} />
      </View>
    </SafeArea>
  );
}
