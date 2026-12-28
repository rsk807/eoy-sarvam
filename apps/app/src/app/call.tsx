import { useIsFocused, useRouter } from "expo-router";
import { useEffect, useEffectEvent, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

import { useCallPermission, useCheckCalls } from "@/call-log";
import type { Checked } from "@/call-log";
import { initialOf } from "@/contact-picker";
import { BackButton, CARD, TYPE, useGoBack } from "@/design";
import { lastDigits } from "@/family";
import { dialLink, isLongEnough } from "@/family-calls";
import type { FamilyCall } from "@/family-calls";
import { messageOf, useMe } from "@/me";
import { Fill, Pop } from "@/motion";
import { AcceptedPill } from "@/photo-check";
import { CALL_MINUTES } from "@/rewards";
import { RoundsPill } from "@/rounds-pill";
import { ScenePage } from "@/scene";
import { useSettings } from "@/settings";
import type { FamilyMember } from "@/settings";
import { clockText } from "@/time";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

/** What the screen shows instead of the list of people. */
type Step =
  | { name: "allow"; person?: FamilyMember }
  | { name: "counted"; call: FamilyCall; earned: number | undefined }
  | { name: "short"; call: FamilyCall }
  | { name: "none"; person: FamilyMember };

const minutesOf = ({ seconds }: FamilyCall) => Math.floor(seconds / 60);

function Page({ onBack, children, footer }: { onBack: () => void; children: ReactNode; footer: ReactNode }) {
  const { data: me } = useMe();
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between px-5 pt-6">
        <BackButton onPress={onBack} />
        {me?.calls ? <RoundsPill left={me.calls.limit - me.calls.paid} limit={me.calls.limit} /> : null}
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, gap: 20, paddingHorizontal: 20, paddingVertical: 20 }}
      >
        {children}
      </ScrollView>
      <View className="gap-3 px-5 pb-6 pt-2">{footer}</View>
    </SafeArea>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <View className="h-16 w-16 items-center justify-center rounded-full bg-charisma-soft">
      <Text allowFontScaling={false} className={`text-charisma ${TYPE.headline}`}>
        {initialOf(name)}
      </Text>
    </View>
  );
}

function PersonCard({
  person,
  longest,
  onCall,
}: {
  person: FamilyMember;
  /** The longest call today that counted. */
  longest: FamilyCall | undefined;
  onCall: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View className={`flex-1 items-center gap-3 p-3 pt-4 ${CARD}`}>
      <Avatar name={person.name} />
      <View className="items-center">
        <Text numberOfLines={1} className={`text-ink ${TYPE.title}`}>
          {person.name}
        </Text>
        {longest ? (
          <View className="flex-row items-center gap-1">
            <Icon name="check" size={14} color="good" />
            <Text className={`text-good ${TYPE.note}`}>
              {t("calls.talkedToday", { time: `${minutesOf(longest)} ${t("units.min")}` })}
            </Text>
          </View>
        ) : (
          <Text className={`text-ink-soft ${TYPE.note}`}>{lastDigits(person.phone)}</Text>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("calls.callNamed", { name: person.name })}
        onPress={onCall}
        className="mt-auto min-h-[48px] w-full flex-row items-center justify-center gap-2 rounded-full bg-charisma-soft px-3 active:opacity-70"
      >
        <Icon name="phone" size={18} color="charisma" />
        <Text className={`text-charisma ${TYPE.labelLarge}`}>{t("calls.call")}</Text>
      </Pressable>
    </View>
  );
}

function ChangeCard({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[190px] flex-1 items-center justify-center gap-3 rounded-[20px] border border-dashed border-line-deep p-3 active:opacity-70"
    >
      <View className="h-16 w-16 items-center justify-center rounded-full bg-sand">
        <Icon name="user-plus" size={24} color="ink-soft" />
      </View>
      <Text className={`text-center text-ink ${TYPE.title}`}>{t("calls.change")}</Text>
    </Pressable>
  );
}

function Note({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <>
      <Icon name={icon} color="charisma" />
      <View className="flex-1">
        <Text className={`text-ink ${TYPE.title}`}>{title}</Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>{text}</Text>
      </View>
    </>
  );
}

function People({
  calls,
  granted,
  problem,
  onBack,
  onCall,
  onAllow,
}: {
  calls: Array<FamilyCall>;
  granted: boolean;
  problem: ReactNode;
  onBack: () => void;
  onCall: (person: FamilyMember) => void;
  onAllow: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { family } = useSettings();
  const { data: me } = useMe();
  const coin = t("coins.charisma");
  const note = me?.calls
    ? me.calls.paid < me.calls.limit
      ? t("calls.note", { count: CALL_MINUTES, points: me.calls.reward, coin })
      : t("calls.capped")
    : t("setup.familyNote", { count: CALL_MINUTES, coin });
  const change = () => router.push("/family");
  const longestWith = (id: string) =>
    calls
      .filter((call) => call.person.id === id && isLongEnough(call))
      .sort((a, b) => b.seconds - a.seconds)[0];
  // In rows of two, with the way to change them last.
  const cards = [...family, undefined];
  const rows = Array.from({ length: Math.ceil(cards.length / 2) }, (_, row) =>
    cards.slice(row * 2, row * 2 + 2),
  );

  return (
    <Page
      onBack={onBack}
      footer={
        <>
          {problem}
          {granted || family.length === 0 ? null : (
            <Pressable
              accessibilityRole="button"
              onPress={onAllow}
              className={`min-h-[64px] flex-row items-center gap-4 px-5 py-3 active:opacity-70 ${CARD}`}
            >
              <Note icon="shield-check" title={t("calls.notEarning")} text={t("calls.notEarningNote")} />
              <Icon name="arrow-right" size={18} color="ink-soft" />
            </Pressable>
          )}
          <View className={`flex-row items-center gap-4 px-5 py-3 ${CARD}`}>
            <Note icon="phone" title={t("calls.normalCall")} text={t("calls.noWhatsApp")} />
          </View>
        </>
      }
    >
      <View className="gap-1">
        <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
          {t("quickAdd.family")}
        </Text>
        <Text className={`text-ink-soft ${TYPE.body}`}>{note}</Text>
      </View>
      {family.length === 0 ? (
        <View className={`gap-4 p-5 ${CARD}`}>
          <Text className={`text-ink ${TYPE.title}`}>{t("calls.nobody")}</Text>
          <Button title={t("calls.choose")} icon="user-plus" onPress={change} />
        </View>
      ) : (
        <View className="gap-3">
          {rows.map((row, index) => (
            <Pop key={row[0]?.id ?? "change"} order={index} className="flex-row gap-3">
              {row.map((person) =>
                person ? (
                  <PersonCard
                    key={person.id}
                    person={person}
                    longest={longestWith(person.id)}
                    onCall={() => onCall(person)}
                  />
                ) : (
                  <ChangeCard key="change" onPress={change} />
                ),
              )}
              {row.length < 2 ? <View className="flex-1" /> : null}
            </Pop>
          ))}
        </View>
      )}
    </Page>
  );
}

function Reason({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <View className="flex-row items-center gap-4 border-t border-line py-4">
      <View className="h-12 w-12 items-center justify-center rounded-2xl bg-charisma-soft">
        <Icon name={icon} color="charisma" />
      </View>
      <View className="flex-1">
        <Text className={`text-ink ${TYPE.title}`}>{title}</Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>{text}</Text>
      </View>
    </View>
  );
}

function Allow({
  person,
  ask,
  problem,
  onBack,
  onCall,
}: {
  person: FamilyMember | undefined;
  ask: ReturnType<typeof useCallPermission>["ask"];
  problem: ReactNode;
  onBack: () => void;
  /** Undefined when the user came here without pressing Call. */
  onCall: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const [refused, setRefused] = useState<"once" | "forGood">();

  const allow = async () => {
    if (refused === "forGood") {
      await Linking.openSettings();
      return;
    }
    const answer = await ask();
    if (answer === "granted") {
      onCall?.();
    } else {
      setRefused(answer === "never_ask_again" ? "forGood" : "once");
    }
  };

  return (
    <Page
      onBack={onBack}
      footer={
        <>
          {problem}
          {refused ? (
            <Text accessibilityLiveRegion="polite" className={`text-center text-ink-soft ${TYPE.note}`}>
              {t(refused === "forGood" ? "calls.refusedForGood" : "calls.refused")}
            </Text>
          ) : null}
          <Button
            title={
              refused === "forGood"
                ? t("common.openSettings")
                : person
                  ? t("calls.allowAndCall", { name: person.name })
                  : t("calls.allow")
            }
            onPress={() => void allow()}
          />
          {onCall ? <Button title={t("calls.callWithout")} kind="secondary" onPress={onCall} /> : null}
        </>
      }
    >
      <View className="flex-1 justify-center gap-8">
        <View className="items-center gap-3">
          <View className="mb-3 h-24 w-24 items-center justify-center rounded-[28px] bg-charisma-soft">
            <Icon name="phone" size={40} color="charisma" />
          </View>
          <Text
            accessibilityRole="header"
            className={`max-w-[290px] text-center text-ink ${TYPE.headlineLarge}`}
          >
            {t("calls.allowTitle")}
          </Text>
          <Text className={`text-center text-ink-soft ${TYPE.body}`}>{t("calls.allowNote")}</Text>
        </View>
        <View>
          <Reason icon="user" title={t("calls.who")} text={t("calls.whoNote")} />
          <Reason icon="smartphone" title={t("calls.stays")} text={t("calls.staysNote")} />
        </View>
      </View>
    </Page>
  );
}

function Counted({
  call,
  earned,
  onDone,
  onOther,
}: {
  call: FamilyCall;
  earned: number | undefined;
  onDone: () => void;
  onOther: () => void;
}) {
  const { t } = useTranslation();
  const { data: me } = useMe();
  return (
    <ScenePage
      header={<AcceptedPill title={t("calls.counted")} />}
      footer={
        <>
          <Button title={t("common.done")} onPress={onDone} />
          <Button title={t("calls.callOther")} kind="secondary" onPress={onOther} />
        </>
      }
    >
      <View className="items-center gap-3">
        <Avatar name={call.person.name} />
        <Text className={`text-center text-scene-soft ${TYPE.body}`}>
          {t("calls.talkedFor", { name: call.person.name })}
        </Text>
        <Text accessibilityRole="header" className="font-headline text-[72px] leading-[84px] text-ink">
          {minutesOf(call)}
          <Text className={TYPE.headlineLarge}> {t("units.min")}</Text>
        </Text>
        <View className={`mt-2 max-w-full flex-row items-center gap-4 p-4 pr-6 ${CARD}`}>
          <View className="h-11 w-11 items-center justify-center rounded-2xl bg-charisma-soft">
            <Icon name="phone" color="charisma" />
          </View>
          <View className="shrink">
            {earned === undefined ? (
              <Text className={`text-ink ${TYPE.body}`}>{t("calls.saved")}</Text>
            ) : (
              <>
                <Text className={`text-ink ${TYPE.title}`}>
                  {earned > 0 ? `+${earned} ${t("coins.charisma")}` : t("coins.capped")}
                </Text>
                {me?.calls ? (
                  <Text className={`text-ink-soft ${TYPE.note}`}>
                    {t("calls.paidToday", { paid: me.calls.paid, limit: me.calls.limit })}
                  </Text>
                ) : null}
              </>
            )}
          </View>
        </View>
      </View>
    </ScenePage>
  );
}

function TooShort({
  call,
  problem,
  onAgain,
  onBack,
}: {
  call: FamilyCall;
  problem: ReactNode;
  onAgain: () => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const { name } = call.person;
  return (
    <Page
      onBack={onBack}
      footer={
        <>
          {problem}
          <Button title={t("calls.callAgain", { name })} onPress={onAgain} />
          <Button title={t("calls.notNow")} kind="secondary" onPress={onBack} />
        </>
      }
    >
      <View className="flex-1 items-center justify-center gap-3">
        <Avatar name={name} />
        <Text className={`text-center text-ink-soft ${TYPE.body}`}>{t("calls.yourCall", { name })}</Text>
        <Text className="font-headline text-[72px] leading-[84px] text-ink">{clockText(call.seconds)}</Text>
        <View className="w-full max-w-[280px] gap-2">
          <View className="h-2.5 overflow-hidden rounded-full bg-sand">
            <Fill value={call.seconds / (CALL_MINUTES * 60)} color="bg-charisma" />
          </View>
          <Text className={`text-right text-ink-soft ${TYPE.note}`}>
            {CALL_MINUTES} {t("units.min")}
          </Text>
        </View>
        <View className="items-center gap-1 pt-6">
          <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headline}`}>
            {t("calls.almost")}
          </Text>
          <Text className={`text-center text-ink-soft ${TYPE.body}`}>
            {t("calls.oneCall", { count: CALL_MINUTES })}
          </Text>
        </View>
      </View>
    </Page>
  );
}

function NoCall({
  person,
  problem,
  onCheck,
  onAgain,
  onBack,
}: {
  person: FamilyMember;
  problem: ReactNode;
  onCheck: () => void;
  onAgain: () => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Page
      onBack={onBack}
      footer={
        <>
          {problem}
          <Button title={t("calls.checkAgain")} onPress={onCheck} />
          <Button title={t("calls.callAgain", { name: person.name })} kind="secondary" onPress={onAgain} />
        </>
      }
    >
      <View className="flex-1 items-center justify-center gap-3">
        <Avatar name={person.name} />
        <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headline}`}>
          {t("calls.none")}
        </Text>
        <Text className={`max-w-[300px] text-center text-ink-soft ${TYPE.body}`}>{t("calls.noneNote")}</Text>
      </View>
    </Page>
  );
}

export default function CallScreen() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const focused = useIsFocused();
  const { family } = useSettings();
  const { data: me } = useMe();
  const { granted, ask } = useCallPermission();
  const [step, setStep] = useState<Step>();
  /** The call this screen is waiting for. */
  const [called, setCalled] = useState<{ person: FamilyMember; at: number }>();
  const [dialFailed, setDialFailed] = useState(false);

  const check = useCheckCalls(({ counted, latest }: Checked, calledAt) => {
    if (counted) {
      setStep({ name: "counted", ...counted });
      setCalled(undefined);
    } else if (called && called.at === calledAt) {
      setStep(latest ? { name: "short", call: latest } : { name: "none", person: called.person });
      if (latest) {
        setCalled(undefined);
      }
    }
  });
  const look = () => check.mutate(called?.at);

  const canLook = granted === true && focused && family.length > 0;
  const lookNow = useEffectEvent(look);
  useEffect(() => {
    if (!canLook) {
      return undefined;
    }
    lookNow();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        lookNow();
      }
    });
    return () => subscription.remove();
  }, [canLook]);

  const showPeople = () => {
    setStep(undefined);
    setCalled(undefined);
    setDialFailed(false);
  };

  const inStep = step !== undefined;
  const leaveStep = useEffectEvent(showPeople);
  useEffect(() => {
    if (!inStep || !focused) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      leaveStep();
      return true;
    });
    return () => subscription.remove();
  }, [inStep, focused]);

  const dial = async (person: FamilyMember) => {
    setStep(undefined);
    setDialFailed(false);
    setCalled({ person, at: Date.now() });
    try {
      await Linking.openURL(dialLink(person.phone));
    } catch {
      setCalled(undefined);
      setDialFailed(true);
    }
  };

  const call = (person: FamilyMember) => {
    const earns = !me?.calls || me.calls.paid < me.calls.limit;
    if (granted || !earns) {
      void dial(person);
    } else {
      setStep({ name: "allow", person });
    }
  };

  const problem = dialFailed ? (
    <ErrorText>{t("calls.dialFailed")}</ErrorText>
  ) : check.error ? (
    <>
      <ErrorText>{messageOf(check.error, t)}</ErrorText>
      <Button title={t("common.tryAgain")} kind="secondary" onPress={look} />
    </>
  ) : null;

  if (granted === undefined || (check.isPending && check.variables !== undefined)) {
    return (
      <SafeArea className="flex-1 items-center justify-center gap-4 bg-canvas px-8">
        <ActivityIndicator colorClassName="accent-ink" size="large" />
        {granted ? (
          <Text accessibilityLiveRegion="polite" className={`text-center text-ink-soft ${TYPE.body}`}>
            {t("calls.checking")}
          </Text>
        ) : null}
      </SafeArea>
    );
  }
  if (step?.name === "allow" && !granted) {
    const { person } = step;
    return (
      <Allow
        person={person}
        ask={ask}
        problem={problem}
        onBack={showPeople}
        onCall={person && (() => void dial(person))}
      />
    );
  }
  if (step?.name === "counted") {
    return <Counted call={step.call} earned={step.earned} onDone={goBack} onOther={showPeople} />;
  }
  if (step?.name === "short") {
    const { person } = step.call;
    return (
      <TooShort call={step.call} problem={problem} onAgain={() => void dial(person)} onBack={showPeople} />
    );
  }
  if (step?.name === "none") {
    const { person } = step;
    return (
      <NoCall
        person={person}
        problem={problem}
        onCheck={look}
        onAgain={() => void dial(person)}
        onBack={showPeople}
      />
    );
  }
  return (
    <People
      calls={check.data?.calls ?? []}
      granted={granted}
      problem={problem}
      onBack={goBack}
      onCall={call}
      onAllow={() => setStep({ name: "allow" })}
    />
  );
}
