import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIsFocused, useRouter } from "expo-router";
import LottieView from "lottie-react-native";
import type { ReactNode } from "react";
import { Alert, Pressable, Text, View } from "react-native";

import { AppTile } from "@/app-logos";
import { getSecondsLeft, readPermissions, requestPermission, stopBlocker } from "@/blocker";
import { CARD, TYPE } from "@/design";
import { CURRENCIES, messageOf, useMe, useUnpair } from "@/me";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { signOut } from "@/passkeys";
import { useReadingProgress } from "@/reading";
import { SceneArt } from "@/scene";
import { Segmented } from "@/segmented";
import { APPS, BACKGROUNDS, useSettings } from "@/settings";
import type { Appearance, Background } from "@/settings";
import { TabPage } from "@/tab-bar";
import { clockText, useEverySecond } from "@/time";
import { Button, COINS, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";

import streakFire from "../../../assets/streak-fire.json";

const DAY_MS = 24 * 60 * 60_000;
const FLAME_SIZE = 236;

function Row({ first = false, children }: { first?: boolean; children: ReactNode }) {
  return (
    <View
      className={`min-h-[60px] flex-row items-center gap-3 px-4 py-3 ${first ? "" : "border-t border-line"}`}
    >
      {children}
    </View>
  );
}

function RowText({ title, note }: { title: string; note: string }) {
  return (
    <View className="flex-1">
      <Text className={`text-ink ${TYPE.title}`}>{title}</Text>
      <Text className={`text-ink-soft ${TYPE.note}`}>{note}</Text>
    </View>
  );
}

/** The last seven days, ending today. */
function Week({ today, activeDays, lit }: Pick<Me, "today" | "activeDays"> & { lit: boolean }) {
  const end = new Date(`${today}T00:00:00Z`).getTime();
  const days = Array.from({ length: 7 }, (_, index) =>
    new Date(end - (6 - index) * DAY_MS).toISOString().slice(0, 10),
  );
  const ink = lit ? "on-streak" : "ink-soft";
  return (
    <View className="flex-row gap-1.5">
      {days.map((day) => {
        const active = activeDays.includes(day);
        const name = new Date(`${day}T00:00:00Z`).toLocaleDateString("en", {
          weekday: "long",
          timeZone: "UTC",
        });
        return (
          <View
            key={day}
            accessible
            accessibilityLabel={`${day === today ? "Today" : name}, ${active ? "task done" : "no task"}`}
            className={`h-14 flex-1 items-center justify-center gap-0.5 rounded-2xl border-2 ${
              active
                ? "border-on-streak bg-on-streak"
                : `${lit ? "bg-on-streak/10" : "bg-ink/10"} ${day !== today ? "border-transparent" : lit ? "border-on-streak" : "border-ink"}`
            }`}
          >
            <Text
              allowFontScaling={false}
              className={`${TYPE.label} ${active ? "text-streak" : lit ? "text-on-streak" : "text-ink"}`}
            >
              {name.slice(0, 1)}
            </Text>
            <View style={{ opacity: active ? 1 : 0.5 }}>
              <Icon name="flame" size={16} color={active ? "streak" : ink} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const streakText = ({ streak, today, activeDays }: Me) => {
  if (streak === 0) {
    return { title: "Start your streak today", note: "Finish one task to light the flame." };
  }
  return {
    title: streak === 1 ? "day in a row" : "days in a row",
    note: activeDays.includes(today) ? "Today is done." : "Finish one task today to keep it.",
  };
};

/** Runs to the edges of the screen, and its colour goes on behind the status bar. */
function Streak({ me }: { me: Me }) {
  const { username, streak, today, activeDays } = me;
  const lit = streak > 0;
  const ink = lit ? "text-on-streak" : "text-ink";
  const { title, note } = streakText(me);
  // Three digits have to fit beside the flame too.
  const size = [200, 168, 124][String(streak).length - 1] ?? 96;
  return (
    <View
      className={`-mx-4 overflow-hidden rounded-b-[36px] px-5 pb-5 pt-3 ${lit ? "bg-streak" : "bg-sand"}`}
    >
      <Text accessibilityRole="header" numberOfLines={1} className={`${ink} ${TYPE.headline}`}>
        @{username}
      </Text>
      <View className="h-[196px] justify-center">
        <View className="absolute -right-9 top-[-24px]" pointerEvents="none">
          {lit ? (
            <LottieView source={streakFire} autoPlay loop style={{ width: FLAME_SIZE, height: FLAME_SIZE }} />
          ) : (
            <View className="items-center justify-center" style={{ width: FLAME_SIZE, height: FLAME_SIZE }}>
              <Icon name="flame" size={132} color="line-deep" />
            </View>
          )}
        </View>
        <Text
          allowFontScaling={false}
          className={`font-headline ${ink}`}
          style={{
            fontSize: size,
            lineHeight: size * 1.1,
            letterSpacing: size * -0.05,
            marginLeft: size * -0.01,
          }}
        >
          {streak}
        </Text>
      </View>
      <Text className={`${ink} ${TYPE.headlineLarge}`}>{title}</Text>
      <Text className={`mb-4 ${ink} ${TYPE.body}`}>{note}</Text>
      <Week today={today} activeDays={activeDays} lit={lit} />
    </View>
  );
}

function Coins({ balances }: Pick<Me, "balances">) {
  return (
    <View className="flex-row gap-2">
      {CURRENCIES.map((currency) => {
        const { label, icon, color, soft, text } = COINS[currency];
        return (
          <View
            key={currency}
            accessible
            accessibilityLabel={`${balances[currency]} ${label} coins`}
            className={`flex-1 items-center gap-1 rounded-[20px] px-1 pb-2.5 pt-3 ${soft}`}
          >
            <Icon name={icon} color={color} />
            <Text numberOfLines={1} adjustsFontSizeToFit className={`text-ink ${TYPE.headline}`}>
              {balances[currency]}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit className={`${text} ${TYPE.note}`}>
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const MISSING = {
  usage: {
    note: "Allow usage access, so we can tell when a blocked app opens.",
    label: "Allow usage access",
  },
  overlay: {
    note: "Allow display over other apps, so we can cover a blocked app.",
    label: "Allow display over other apps",
  },
};

function BlockedApps() {
  const { unguarded, setGuarded } = useSettings();
  const secondsLeft = useEverySecond(getSecondsLeft);
  const { data: granted } = useQuery({
    queryKey: ["permissions"],
    queryFn: readPermissions,
    // Android's settings report nothing back, so look again whenever they return here.
    subscribed: useIsFocused(),
  });
  const missing = granted && (!granted.usage ? "usage" : !granted.overlay ? "overlay" : undefined);
  const locked = APPS.length - unguarded.length;
  const lockedText =
    locked === 0
      ? "Nothing is locked"
      : secondsLeft > 0
        ? `Unlocked, ${clockText(secondsLeft)} left`
        : `${locked} ${locked === 1 ? "app" : "apps"} locked`;

  const change = ({ id, name }: (typeof APPS)[number]) => {
    if (unguarded.includes(id)) {
      setGuarded(id, true);
      return;
    }
    Alert.alert(`Stop blocking ${name}?`, "It will open any time, without spending coins.", [
      { text: "Keep it locked", style: "cancel" },
      { text: "Stop blocking", style: "destructive", onPress: () => setGuarded(id, false) },
    ]);
  };

  return (
    <>
      {missing ? (
        <View className={`flex-row items-center gap-3 px-4 py-3 ${CARD}`}>
          <Icon name="shield-off" size={22} color="strength" />
          <RowText title="Blocking is off" note={MISSING[missing].note} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={MISSING[missing].label}
            hitSlop={6}
            onPress={() => void requestPermission[missing]()}
            className="h-9 justify-center rounded-full bg-ink px-4 active:opacity-80"
          >
            <Text className={`text-on-ink ${TYPE.label}`}>Allow</Text>
          </Pressable>
        </View>
      ) : null}
      <View className="flex-row items-center gap-3 px-1 py-2">
        <RowText title={missing ? "Apps to block" : lockedText} note="Tap one to change it" />
        <View className="flex-row gap-2">
          {APPS.map((app) => {
            const guarded = !unguarded.includes(app.id);
            return (
              <Pressable
                key={app.id}
                accessibilityRole="switch"
                accessibilityLabel={`Block ${app.name}`}
                accessibilityState={{ checked: guarded }}
                onPress={() => change(app)}
                className="active:opacity-70"
              >
                <View style={{ opacity: guarded ? 1 : 0.3 }}>
                  <AppTile id={app.id} size={48} />
                </View>
                {guarded ? (
                  <View className="absolute -bottom-1.5 -right-1.5 h-[22px] w-[22px] items-center justify-center rounded-full border-2 border-canvas bg-ink">
                    <Icon name="lock" size={10} color="on-ink" />
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    </>
  );
}

const LOOKS: Array<{ id: Appearance; label: string; icon: IconName }> = [
  { id: "system", label: "Auto", icon: "smartphone" },
  { id: "light", label: "Light", icon: "sun" },
  { id: "dark", label: "Dark", icon: "moon" },
];

function Look() {
  const { appearance, setAppearance } = useSettings();
  return <Segmented label="Appearance" options={LOOKS} value={appearance} onChange={setAppearance} />;
}

const BACKGROUND_NAMES: Record<Background, string> = {
  daily: "Daily",
  lake: "Lake",
  ocean: "Ocean",
  aurora: "Aurora",
  desert: "Desert",
};
const THUMB = { width: 56, height: 84 };

function Backgrounds() {
  const { background, setBackground } = useSettings();
  return (
    <View className="gap-3 px-1 py-2">
      <View>
        <Text className={`text-ink ${TYPE.title}`}>Background</Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>Daily shows a new one each day</Text>
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Background"
        className="flex-row justify-between"
      >
        {BACKGROUNDS.map((id) => {
          const selected = id === background;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityLabel={BACKGROUND_NAMES[id]}
              accessibilityState={{ checked: selected }}
              onPress={() => setBackground(id)}
              className="items-center gap-1 active:opacity-70"
            >
              <View
                className={`rounded-[18px] border-2 p-0.5 ${selected ? "border-ink" : "border-transparent"}`}
              >
                <View
                  className="items-center justify-center overflow-hidden rounded-[14px] bg-sand"
                  style={THUMB}
                >
                  {id === "daily" ? (
                    <Icon name="shuffle" size={22} color="ink" />
                  ) : (
                    <View className="absolute inset-0">
                      <SceneArt name={id} {...THUMB} still />
                    </View>
                  )}
                </View>
              </View>
              <Text className={`${selected ? "text-ink" : "text-ink-soft"} ${TYPE.label}`}>
                {BACKGROUND_NAMES[id]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Laptops({ me: { laptops, agent } }: { me: Me }) {
  const router = useRouter();
  const unpair = useUnpair();
  const confirmRemove = ({ id, name }: Me["laptops"][number]) =>
    Alert.alert(`Remove ${name}?`, "It stops reporting when your AI agent works. You can pair it again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => unpair.mutate(id) },
    ]);
  return (
    <View className={`overflow-hidden ${CARD}`}>
      {laptops.map((laptop, index) => {
        const working = agent.working && agent.laptop === laptop.name;
        return (
          <Row key={laptop.id} first={index === 0}>
            <Icon name="laptop" size={22} color={working ? "mind" : "ink"} />
            <RowText title={laptop.name} note={working ? "AI agent is working" : "AI agent is idle"} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${laptop.name}`}
              hitSlop={16}
              disabled={unpair.isPending}
              onPress={() => confirmRemove(laptop)}
              className="active:opacity-70"
            >
              <Text className={`text-bad ${TYPE.label}`}>Remove</Text>
            </Pressable>
          </Row>
        );
      })}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/setup/pair")}
        className="active:opacity-70"
      >
        <Row first={laptops.length === 0}>
          <Icon name={laptops.length === 0 ? "laptop" : "plus"} size={22} />
          <RowText
            title={laptops.length === 0 ? "Pair a laptop" : "Pair another laptop"}
            note="Time costs more while AI works"
          />
          <Icon name="arrow-right" color="ink-soft" />
        </Row>
      </Pressable>
      {unpair.isError ? (
        <View className="px-4 pb-4">
          <ErrorText>{messageOf(unpair.error)}</ErrorText>
        </View>
      ) : null}
    </View>
  );
}

export default function ProfileScreen() {
  const client = useQueryClient();
  const { data } = useMe();
  const reset = useSettings((settings) => settings.reset);

  const confirmSignOut = () => {
    Alert.alert("Sign out?", "Your coins and streak are kept. Use your passkey to sign in again.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          stopBlocker();
          reset();
          useReadingProgress.getState().reset();
          client.clear();
          await signOut();
        },
      },
    ]);
  };

  return (
    <TabPage top={0} statusBar={data && (data.streak > 0 ? "bg-streak" : "bg-sand")}>
      <MeGate>
        {(me) => (
          <>
            <Streak me={me} />
            <Coins balances={me.balances} />
            <BlockedApps />
            <Laptops me={me} />
            <Look />
            <Backgrounds />
            <Button title="Sign out" kind="quiet" onPress={confirmSignOut} />
          </>
        )}
      </MeGate>
    </TabPage>
  );
}
