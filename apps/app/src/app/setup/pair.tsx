import { useMutation, useQuery } from "@tanstack/react-query";
import { setStringAsync } from "expo-clipboard";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Share, Text, View } from "react-native";

import { api } from "@/api";
import { TYPE } from "@/design";
import { useMe } from "@/me";
import { PairedDevices } from "@/paired-devices";
import { ScenePage } from "@/scene";
import { useSettings } from "@/settings";
import { StepHeader } from "@/setup";
import { CommandLine, Terminal, commandFor } from "@/terminal";
import { countdownText, useNow } from "@/time";
import { Button, ErrorText, Icon } from "@/ui";

const CODE_TEXT = "font-code-soft text-[13px] leading-[22px]";

/** The laptop paired on this screen. During setup any laptop counts, so nobody has to pair the same one again. */
const usePairedLaptop = (onboarded: boolean) => {
  const laptops = useMe(3000).data?.laptops;
  const [known, setKnown] = useState(laptops);
  if (known === undefined && laptops !== undefined) {
    setKnown(laptops);
  }
  return onboarded ? laptops?.find(({ id }) => known?.every((laptop) => laptop.id !== id)) : laptops?.at(-1);
};

/** What the laptop tool prints, which is always in English. */
const PRINTED = { question: "Continue? [y/N] ", yes: "y", paired: "Paired." };

/** How it went on the laptop, and what they have to do next. */
function PairedOutput() {
  const { t } = useTranslation();
  return (
    <View className="gap-0.5">
      <Text className={`text-night-soft ${CODE_TEXT}`}>
        {PRINTED.question}
        <Text className="font-code text-night-text">{PRINTED.yes}</Text>
      </Text>
      <View className="flex-row items-center gap-1.5">
        <Icon name="check" size={14} strokeWidth={3.5} color="night-good" />
        <Text className="font-code text-[13px] leading-[22px] text-night-good">{PRINTED.paired}</Text>
      </View>
      <Text className={`text-night-soft ${CODE_TEXT}`}>{t("setup.restartClaude")}</Text>
    </View>
  );
}

export default function PairScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { onboarded } = useSettings();
  const laptop = usePairedLaptop(onboarded);
  const connected = laptop !== undefined;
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
  const copy = useMutation({ mutationFn: (text: string) => setStringAsync(text) });
  const send = useMutation({ mutationFn: (message: string) => Share.share({ message }) });

  const secondsLeft = (new Date(pairing.data?.expiresAt ?? 0).getTime() - useNow()) / 1000;
  const expired = pairing.data !== undefined && secondsLeft <= 0;
  const code = expired && !connected ? undefined : pairing.data?.code;
  const command = code === undefined ? undefined : commandFor(code);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };
  const goOn = onboarded ? goBack : () => router.navigate("/setup/gym");

  return (
    <ScenePage
      header={
        <>
          <StepHeader step={onboarded ? undefined : 2} onBack={goBack} />
          <View accessibilityLiveRegion="polite" className="items-center gap-1 px-3 pt-8">
            <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
              {laptop ? t("common.connected", { name: laptop.name }) : t("setup.searching")}
            </Text>
            <Text className={`text-center text-scene-soft ${TYPE.body}`}>
              {t(connected ? "profile.pairNote" : "setup.searchingNote")}
            </Text>
          </View>
        </>
      }
      footer={
        <>
          <Terminal
            title={t("setup.terminal")}
            aside={
              command === undefined || connected ? null : (
                <Text
                  numberOfLines={1}
                  className={`text-night-soft ${TYPE.label}`}
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {t("setup.expiresIn", { time: countdownText(secondsLeft) })}
                </Text>
              )
            }
          >
            {code === undefined ? null : <CommandLine code={code} done={connected} />}
            {connected ? <PairedOutput /> : null}
            {command === undefined || connected ? null : (
              <Text className={`text-night-soft ${CODE_TEXT}`}>{`# ${t("setup.typeYes")}`}</Text>
            )}
            {command !== undefined || connected ? null : (
              <View className="flex-1 items-center justify-center">
                {pairing.isFetching ? (
                  <ActivityIndicator colorClassName="accent-night-text" />
                ) : (
                  <Text
                    accessibilityLiveRegion="polite"
                    className={`text-center text-night-text ${TYPE.body}`}
                  >
                    {t(expired ? "setup.codeExpired" : "setup.codeFailed")}
                  </Text>
                )}
              </View>
            )}
          </Terminal>
          {copy.isError ? <ErrorText>{t("setup.copyFailed")}</ErrorText> : null}
          {send.isError ? <ErrorText>{t("setup.sendFailed")}</ErrorText> : null}
          {connected ? (
            <Button title={t(onboarded ? "common.done" : "common.continue")} onPress={goOn} />
          ) : command === undefined ? (
            <Button
              title={t("setup.newCode")}
              busy={pairing.isFetching}
              onPress={() => void pairing.refetch()}
            />
          ) : (
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Button icon="send" title={t("setup.sendCommand")} onPress={() => send.mutate(command)} />
              </View>
              <Button
                kind="secondary"
                icon={copy.isSuccess && copy.variables === command ? "check" : "copy"}
                title={t(copy.isSuccess && copy.variables === command ? "setup.copied" : "setup.copy")}
                onPress={() => copy.mutate(command)}
              />
            </View>
          )}
          {onboarded || connected ? null : <Button kind="quiet" title={t("setup.later")} onPress={goOn} />}
        </>
      }
    >
      <PairedDevices connected={connected} />
    </ScenePage>
  );
}
