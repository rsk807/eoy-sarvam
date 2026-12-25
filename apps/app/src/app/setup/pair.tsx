import { useMutation, useQuery } from "@tanstack/react-query";
import { setStringAsync } from "expo-clipboard";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { messageOf, useMe, useRefreshMe } from "@/me";
import { createPairingCode, pairDemoLaptop } from "@/mock/backend";
import { PairingArt } from "@/pairing-art";
import { useSettings } from "@/settings";
import { RAISED, SetupPage, SetupTitle, StepHeader, TYPE } from "@/setup";
import { countdownText, useNow } from "@/time";
import { Button, ErrorText, Icon } from "@/ui";

export default function PairScreen() {
  const router = useRouter();
  const { onboarded } = useSettings();
  const { data: me } = useMe(3000);
  const refreshMe = useRefreshMe();
  const pairing = useQuery({
    queryKey: ["pairing-code"],
    queryFn: createPairingCode,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const copy = useMutation({
    mutationFn: async (text: string) => {
      await setStringAsync(text);
      await pairDemoLaptop();
      await refreshMe();
    },
  });

  const secondsLeft = ((pairing.data?.expiresAt ?? 0) - useNow()) / 1000;
  const expired = pairing.data !== undefined && secondsLeft <= 0;
  const code = expired ? undefined : pairing.data?.code;
  const command = code === undefined ? undefined : `bunx stop-procrastinating pair ${code}`;
  const laptop = me?.laptops.at(-1);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  return (
    <SetupPage>
      <StepHeader step={onboarded ? undefined : 2} onBack={goBack} />
      <SetupTitle
        title="Pair your laptop agent"
        text="Link Claude Code or your local agent so your phone knows when to guard your focus."
      />

      <View className="gap-3">
        <View className={`flex-row items-center justify-between gap-4 p-4 ${RAISED}`}>
          <View className="flex-1 gap-1">
            <Text className={`text-ink-soft ${TYPE.label}`}>6-Digit Pairing Code</Text>
            {code === undefined ? null : (
              <Text
                className="font-headline text-[28px] leading-[34px] tracking-[1.4px] text-ink"
                style={{ fontVariant: ["tabular-nums"] }}
                accessibilityLabel={code.split("").join(" ")}
              >
                {code.slice(0, 3)} {code.slice(3)}
              </Text>
            )}
            {pairing.isPending ? <ActivityIndicator className="self-start" color="#111318" /> : null}
            {code === undefined ? null : (
              <Text className={`text-ink-soft ${TYPE.note}`} style={{ fontVariant: ["tabular-nums"] }}>
                Expires in {countdownText(secondsLeft)}
              </Text>
            )}
            {expired || pairing.isError ? (
              <>
                <Text className={`text-ink-soft ${TYPE.note}`}>
                  {expired ? "This code has expired" : "Couldn't get a code"}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={pairing.isFetching}
                  hitSlop={14}
                  onPress={() => void pairing.refetch()}
                >
                  <Text className={`text-mind ${TYPE.labelLarge}`}>Get a new code</Text>
                </Pressable>
              </>
            ) : null}
          </View>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="h-[104px] w-[104px] items-center justify-center rounded-2xl border-2 border-line bg-canvas"
          >
            <PairingArt />
          </View>
        </View>

        {command === undefined ? null : (
          <View className="gap-3 rounded-[20px] border-2 border-night-card bg-night p-4">
            <View className="flex-row items-center justify-between gap-2">
              <Text className={`text-night-text ${TYPE.label}`}>Claude Code Hook Command</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy command"
                disabled={copy.isPending}
                hitSlop={12}
                onPress={() => copy.mutate(command)}
                className="flex-row items-center gap-1 rounded-full border border-ink-soft bg-night-card px-3 py-1 active:opacity-70"
              >
                <Icon name="content-copy" size={15} color="#F8FAFC" />
                <Text className={`text-night-text ${TYPE.label}`}>
                  {copy.variables === command && !copy.isError ? "Copied!" : "Copy"}
                </Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="rounded-2xl bg-night-card"
              contentContainerStyle={{ minHeight: 48, alignItems: "center", paddingHorizontal: 12 }}
            >
              <Text selectable className={`text-night-text ${TYPE.code}`}>
                {command}
              </Text>
            </ScrollView>
          </View>
        )}
        {copy.isError ? <ErrorText>{messageOf(copy.error)}</ErrorText> : null}
      </View>

      <View className="gap-3 py-2">
        <View
          accessibilityLiveRegion="polite"
          className={`flex-row items-center gap-2 self-center rounded-full border px-4 py-2 ${laptop ? "border-good bg-good-soft" : "border-line bg-sand"}`}
        >
          <View className={`h-2 w-2 rounded-full ${laptop ? "bg-good" : "bg-ink-soft"}`} />
          <Text className={`${laptop ? "text-good" : "text-ink-soft"} ${TYPE.label}`}>
            {laptop ? `Connected: ${laptop.name}` : "Waiting for your laptop"}
          </Text>
        </View>
        <Button
          title={onboarded ? "Done" : "Continue"}
          onPress={onboarded ? goBack : () => router.push("/setup/gym")}
        />
      </View>
    </SetupPage>
  );
}
