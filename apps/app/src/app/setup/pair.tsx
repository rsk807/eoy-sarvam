import { useQuery } from "@tanstack/react-query";
import { setStringAsync } from "expo-clipboard";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { API_URL, api } from "@/api";
import { messageOf, useMe } from "@/me";
import { clockText, useNow } from "@/time";
import { Button, Card, ErrorText, Heading, Icon, Pill, SafeArea } from "@/ui";

export default function PairScreen() {
  const router = useRouter();
  const { data: me } = useMe(3000);
  const [copied, setCopied] = useState(false);
  const pairing = useQuery({
    queryKey: ["pairing-code"],
    queryFn: async () => {
      const response = await api["pairing-codes"].$post();
      if (response.status !== 201) {
        throw new Error(`/pairing-codes: ${response.status}`);
      }
      return response.json();
    },
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  const expiresAt = pairing.data ? new Date(pairing.data.expiresAt).getTime() : 0;
  const secondsLeft = (expiresAt - useNow()) / 1000;
  const expired = pairing.data !== undefined && secondsLeft <= 0;
  const command = pairing.data ? `bun run pair ${pairing.data.code} --api ${API_URL}` : "";
  const laptop = me?.laptops.at(-1);

  const close = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  return (
    <SafeArea className="flex-1 bg-canvas">
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 20, gap: 16 }}>
        <View className="gap-2 pt-8">
          <Heading>Pair your laptop</Heading>
          <Text className="font-body text-base text-ink-soft">
            Your phone then knows when Claude Code is working. It only ever hears “working” or “idle”.
          </Text>
        </View>

        <Card className="items-center gap-1 py-6">
          <Text className="font-strong text-sm text-ink-soft">Pairing code</Text>
          {pairing.isPending ? <ActivityIndicator color="#111318" /> : null}
          {pairing.isError ? <ErrorText>{messageOf(pairing.error)}</ErrorText> : null}
          {pairing.data ? (
            <>
              <Text
                className="font-code text-4xl text-ink"
                accessibilityLabel={pairing.data.code.split("").join(" ")}
              >
                {pairing.data.code.slice(0, 3)} {pairing.data.code.slice(3)}
              </Text>
              <Text className="font-body text-sm text-ink-soft">
                {expired ? "This code has expired" : `Expires in ${clockText(secondsLeft)}`}
              </Text>
            </>
          ) : null}
        </Card>

        {pairing.isError || expired ? (
          <Button title="Get a new code" kind="secondary" onPress={() => void pairing.refetch()} />
        ) : null}

        {pairing.data && !expired ? (
          <View className="gap-3 rounded-[20px] bg-night p-4">
            <View className="flex-row items-center justify-between">
              <Text className="font-strong text-sm text-white">Run this in the project folder</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy command"
                hitSlop={10}
                className="flex-row items-center gap-1.5"
                onPress={async () => {
                  await setStringAsync(command);
                  setCopied(true);
                }}
              >
                <Icon name={copied ? "check" : "content-copy"} size={16} color="#FFFFFF" />
                <Text className="font-strong text-sm text-white">{copied ? "Copied" : "Copy"}</Text>
              </Pressable>
            </View>
            <Text selectable className="font-code text-sm leading-6 text-white">
              {command}
            </Text>
          </View>
        ) : null}

        <View className="flex-1 items-center justify-end gap-4 pt-4">
          {laptop ? <Pill label={`Paired with ${laptop.name}`} soft="bg-good-soft" text="text-good" /> : null}
          <View className="w-full">
            <Button
              title={laptop ? "Done" : "Do this later"}
              kind={laptop ? "primary" : "secondary"}
              onPress={close}
            />
          </View>
        </View>
      </ScrollView>
    </SafeArea>
  );
}
