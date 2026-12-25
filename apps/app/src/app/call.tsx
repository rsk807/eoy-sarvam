import { useQuery } from "@tanstack/react-query";
import { useIsFocused, useRouter } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";

import { CallBanner } from "@/call-banner";
import { askToReadCalls, markClaimed, mayReadCalls, readFamilyCalls } from "@/calls";
import type { CallHistory, FamilyCall } from "@/calls";
import { SwipeHint, SwipeableContact, useContactEditor } from "@/contact-editor";
import { initialOf } from "@/contact-picker";
import { CARD, Page, PageHeader, TYPE } from "@/design";
import { maskPhone, tagOf } from "@/family";
import { CALL_MINUTES, CALL_REWARD } from "@/rewards";
import { useSettings } from "@/settings";
import type { FamilyMember } from "@/settings";
import { Button, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";

const AVATARS = [
  { box: "bg-charisma-soft", text: "text-charisma", button: "bg-charisma" },
  { box: "bg-mind-soft", text: "text-mind", button: "bg-ink" },
] as const;

const durationText = (seconds: number) => `${Math.floor(seconds / 60)}m ${seconds % 60}s`;

function PersonCard({
  person,
  index,
  lastCalled,
  onCall,
}: {
  person: FamilyMember;
  index: number;
  /** Undefined while the call history cannot be read. */
  lastCalled: string | undefined;
  onCall: () => void;
}) {
  const look = AVATARS[index % 2 === 0 ? 0 : 1];
  const tag = tagOf(person);
  return (
    <View className={`flex-row items-center justify-between gap-3 p-4 ${CARD}`}>
      <View className="flex-1 flex-row items-center gap-3">
        <View className={`h-12 w-12 items-center justify-center rounded-full ${look.box}`}>
          <Text className={`font-headline text-[16px] leading-[22px] ${look.text}`}>
            {initialOf(person.name)}
          </Text>
        </View>
        <View className="flex-1 gap-1">
          <Text numberOfLines={1} className={`text-ink ${TYPE.title}`}>
            {person.name}
          </Text>
          {tag ? (
            <View className="self-start rounded-full bg-sand px-2 py-0.5">
              <Text numberOfLines={1} className="font-note text-[11px] leading-4 text-ink-soft">
                {tag}
              </Text>
            </View>
          ) : null}
          <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`}>
            {maskPhone(person.phone)}
          </Text>
          {lastCalled === undefined ? null : (
            <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`}>
              {lastCalled}
            </Text>
          )}
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Call ${person.name}${tag ? `, ${tag}` : ""}`}
        hitSlop={2}
        onPress={onCall}
        className={`min-h-[44px] flex-row items-center gap-1 rounded-full px-4 py-2 active:opacity-80 ${look.button}`}
      >
        <Icon name="phone" size={16} color="#FFFFFF" />
        <Text className={`text-white ${TYPE.label}`}>Call</Text>
      </Pressable>
    </View>
  );
}

function Notice({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View className="flex-row items-center gap-2 rounded-[20px] border border-line bg-card px-4 py-3">
      <Icon name={icon} size={20} color="#5A6070" />
      <Text accessibilityLiveRegion="polite" className={`flex-1 text-ink ${TYPE.label}`}>
        {text}
      </Text>
    </View>
  );
}

function CallStatus({
  latest,
  claimable,
  onClaim,
}: Pick<CallHistory, "latest" | "claimable"> & { onClaim: (call: FamilyCall) => void }) {
  if (claimable) {
    return (
      <View
        accessibilityLiveRegion="polite"
        className="flex-row items-center gap-2 rounded-[20px] border border-health bg-health-soft py-2 pl-4 pr-2"
      >
        <Icon name="circle-check" size={20} color="#15803D" />
        <Text className={`flex-1 text-ink ${TYPE.label}`} style={{ fontVariant: ["tabular-nums"] }}>
          Last call: {durationText(claimable.seconds)}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => onClaim(claimable)}
          className="min-h-[48px] justify-center rounded-full bg-ink px-4 active:opacity-80"
        >
          <Text className={`text-white ${TYPE.label}`}>Claim +{CALL_REWARD} Charisma</Text>
        </Pressable>
      </View>
    );
  }
  if (latest && latest.seconds < CALL_MINUTES * 60) {
    return (
      <View
        accessible
        accessibilityLiveRegion="polite"
        className="gap-2 rounded-[20px] border border-line bg-card px-4 py-3"
      >
        <View className="flex-row items-center justify-between gap-2">
          <Text numberOfLines={1} className={`flex-1 text-ink ${TYPE.label}`}>
            Last call · {latest.member.name}
          </Text>
          <Text className="font-code text-[12px] leading-4 text-charisma">
            {durationText(latest.seconds)} / {CALL_MINUTES}m
          </Text>
        </View>
        <View className="h-2 overflow-hidden rounded-full bg-sand">
          <View
            className="h-full rounded-full bg-charisma"
            style={{ width: `${(latest.seconds / (CALL_MINUTES * 60)) * 100}%` }}
          />
        </View>
        <Text className={`text-ink-soft ${TYPE.note}`}>
          One call of {CALL_MINUTES} minutes or more counts.
        </Text>
      </View>
    );
  }
  return <Notice icon="phone" text="Call someone, then come back here to claim it." />;
}

/** Checks the phone's own call history again each time the app comes back from a call. */
const useCalls = (family: Array<FamilyMember>) => {
  const focused = useIsFocused();
  const permission = useQuery({ queryKey: ["call-permission"], queryFn: mayReadCalls });
  const calls = useQuery({
    queryKey: ["family-calls", family.map(({ phone }) => phone)],
    queryFn: () => readFamilyCalls(family),
    enabled: permission.data === true && family.length > 0,
    // Android can write a call to its history a few seconds after the user is back here.
    refetchInterval: focused ? 5000 : false,
  });
  return { permission, calls };
};

export default function CallFamilyScreen() {
  const router = useRouter();
  const family = useSettings((settings) => settings.family);
  const { permission, calls } = useCalls(family);
  const editor = useContactEditor();
  const [dialError, setDialError] = useState(false);

  const allow = async () => {
    if ((await askToReadCalls()) === "never") {
      await Linking.openSettings();
    }
    await permission.refetch();
  };

  const dial = async (phone: string) => {
    try {
      setDialError(false);
      await Linking.openURL(`tel:${phone}`);
    } catch {
      setDialError(true);
    }
  };

  const claim = (call: FamilyCall) => {
    markClaimed(call);
    router.replace({
      pathname: "/reward",
      params: { title: "Lovely call", currency: "charisma", amount: CALL_REWARD },
    });
  };

  const lastCalledText = (id: string) => {
    if (!calls.data) {
      return undefined;
    }
    const ago = calls.data.lastCalled[id];
    return ago ? `Called ${ago}` : "No recent calls";
  };

  if (family.length === 0) {
    return (
      <Page
        footer={
          <View className="pb-2">
            <Button title="Add Contact" icon="user-plus" onPress={editor.add} />
          </View>
        }
      >
        <View className="pt-1">
          <PageHeader size="large" title="Call Family" />
        </View>
        <CallBanner family={family} />
        <View className="flex-1 items-center justify-center gap-2">
          <Text className={`text-ink ${TYPE.title}`}>Nobody to call yet</Text>
          <Text className={`text-center text-ink-soft ${TYPE.body}`}>
            Choose the people you want to talk to more often.
          </Text>
        </View>
        {editor.sheet}
      </Page>
    );
  }

  return (
    <Page
      gap={12}
      footer={
        <View className="gap-3 pb-2">
          {dialError ? <ErrorText>{"Couldn't open your phone's dialer."}</ErrorText> : null}
          {permission.data === false ? (
            <>
              <Notice
                icon="lock"
                text="Allow call history to check your calls. It never leaves this phone."
              />
              <Button title="Allow Call History" onPress={() => void allow()} />
            </>
          ) : (
            <>
              {permission.isError || calls.isError ? (
                <>
                  <ErrorText>{"Couldn't read your call history."}</ErrorText>
                  <Button
                    title="Try again"
                    kind="secondary"
                    busy={permission.isFetching || calls.isFetching}
                    onPress={() => void (permission.isError ? permission.refetch() : calls.refetch())}
                  />
                </>
              ) : calls.data ? (
                <CallStatus {...calls.data} onClaim={claim} />
              ) : (
                <Notice icon="clock" text="Checking your calls" />
              )}
            </>
          )}
          <Button title="Add Contact" icon="user-plus" kind="secondary" onPress={editor.add} />
        </View>
      }
    >
      <View className="gap-3 pt-1">
        <PageHeader size="large" title="Call Family" />
        <CallBanner family={family} />
      </View>
      <View className="gap-3">
        {family.map((person, index) => (
          <SwipeableContact
            key={person.id}
            name={person.name}
            onEdit={() => editor.edit(person)}
            onRemove={() => editor.remove(person)}
          >
            <PersonCard
              person={person}
              index={index}
              lastCalled={lastCalledText(person.id)}
              onCall={() => void dial(person.phone)}
            />
          </SwipeableContact>
        ))}
        <SwipeHint />
      </View>
      {editor.sheet}
    </Page>
  );
}
