import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIsFocused, useRouter } from "expo-router";
import type { TFunction } from "i18next";
import { useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { LinearTransition } from "react-native-reanimated";

import { AppIcon } from "@/app-logos";
import { ask } from "@/ask";
import { getSecondsLeft, readPermissions, requestPermission, stopBlocker } from "@/blocker";
import { BEDTIME } from "@/breath";
import { CatHead } from "@/cat";
import { CARD, TYPE } from "@/design";
import { hourText, weekdayLetter, weekdayText } from "@/i18n/format";
import { AppLanguageSheet } from "@/language-sheet";
import { LANGUAGES } from "@/languages";
import { LockRow, useFreshLocks } from "@/lock-row";
import { oftenLocked, useLockedApps, usePhoneApps } from "@/locked-apps";
import { CURRENCIES, messageOf, useMe, useUnpair } from "@/me";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { MotionView, pop } from "@/motion";
import { signOut } from "@/passkeys";
import { useReadingProgress } from "@/reading";
import { SceneArt } from "@/scene";
import { Segmented } from "@/segmented";
import { BACKGROUNDS, useLanguage, useSettings } from "@/settings";
import type { Appearance } from "@/settings";
import { StreakFire } from "@/streak-fire";
import { SwitchRow } from "@/switch-row";
import { TabPage } from "@/tab-bar";
import { DAY_MS, clockText, useEverySecond } from "@/time";
import { useTries } from "@/tries";
import { Button, COINS, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";
import { waterGoal } from "@/water-goal";
import { useWeek } from "@/week";

const FLAME_SIZE = 236;
/** Wide enough for a name such as Instagram. */
const APP_WIDTH = 72;
/** How many apps the card suggests to lock. */
const OFFERED = 2;

function Row({ first = false, children }: { first?: boolean; children: ReactNode }) {
  return (
    <View
      className={`min-h-[60px] flex-row items-center gap-3 px-4 py-3 ${first ? "" : "border-t border-line"}`}
    >
      {children}
    </View>
  );
}

function RowText({ title, note }: { title: string; note?: string }) {
  return (
    <View className="flex-1">
      <Text className={`text-ink ${TYPE.title}`}>{title}</Text>
      {note ? <Text className={`text-ink-soft ${TYPE.note}`}>{note}</Text> : null}
    </View>
  );
}

/** The last seven days, ending today. */
function Week({ today, activeDays, lit }: Pick<Me, "today" | "activeDays"> & { lit: boolean }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const end = new Date(`${today}T00:00:00Z`).getTime();
  const days = Array.from({ length: 7 }, (_, index) =>
    new Date(end - (6 - index) * DAY_MS).toISOString().slice(0, 10),
  );
  const ink = lit ? "on-streak" : "ink-soft";
  return (
    <View className="flex-row gap-1.5">
      {days.map((day) => {
        const active = activeDays.includes(day);
        const name = day === today ? t("common.today") : weekdayText(day, language);
        return (
          <View
            key={day}
            accessible
            accessibilityLabel={`${name}, ${t(active ? "common.taskDone" : "common.noTask")}`}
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
              {weekdayLetter(day, language)}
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

const streakText = ({ streak, today, activeDays }: Me, t: TFunction) => {
  if (streak === 0) {
    return { title: t("profile.startStreak"), note: t("profile.startStreakNote") };
  }
  return {
    title: t("profile.daysInARow", { count: streak }),
    note: t(activeDays.includes(today) ? "profile.todayDone" : "profile.keepStreak"),
  };
};

/** Runs to the edges of the screen, and its colour goes on behind the status bar. */
function Streak({ me }: { me: Me }) {
  const { t } = useTranslation();
  const { username, streak, today, activeDays } = me;
  const lit = streak > 0;
  const ink = lit ? "text-on-streak" : "text-ink";
  const { title, note } = streakText(me, t);
  // Three digits have to fit beside the flame too.
  const size = [200, 168, 124][String(streak).length - 1] ?? 96;
  return (
    <View
      className={`-mx-4 overflow-hidden rounded-b-[36px] px-5 pb-5 pt-3 ${lit ? "bg-streak" : "bg-sand"}`}
    >
      <Text accessibilityRole="header" numberOfLines={1} className={`${ink} ${TYPE.headline}`}>
        {`@${username}`}
      </Text>
      <View className="h-[196px] justify-center">
        <View className="absolute -right-9 top-[-24px]" pointerEvents="none">
          {lit ? (
            <StreakFire style={{ width: FLAME_SIZE, height: FLAME_SIZE }} />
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
  const { t } = useTranslation();
  return (
    <View className="flex-row gap-2">
      {CURRENCIES.map((currency) => {
        const { icon, color, soft, text } = COINS[currency];
        const label = t(`coins.${currency}`);
        return (
          <View
            key={currency}
            accessible
            accessibilityLabel={t("profile.balance", { count: balances[currency], coin: label })}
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

function BlockedApps() {
  const { t } = useTranslation();
  const router = useRouter();
  const secondsLeft = useEverySecond(getSecondsLeft);
  const { data: granted } = useQuery({
    queryKey: ["permissions"],
    queryFn: readPermissions,
    // Android's settings report nothing back, so look again whenever they return here.
    subscribed: useIsFocused(),
  });
  const missing = granted && (!granted.usage ? "usage" : !granted.overlay ? "overlay" : undefined);
  const onBreak = secondsLeft > 0;
  const locked = useLockedApps();
  const { data: phoneApps = [] } = usePhoneApps();
  const { fresh, lock } = useFreshLocks();
  // One that was just locked stays, so a second tap cannot lock the next one.
  const offered = oftenLocked(phoneApps)
    .filter(({ id }) => fresh.includes(id) || !locked.some((app) => app.id === id))
    .slice(0, OFFERED);
  const lockedText = onBreak
    ? t("profile.unlocked", { time: clockText(secondsLeft) })
    : t("common.appsLocked", { count: locked.length });

  return (
    <>
      {missing ? (
        <View className={`flex-row items-center gap-3 px-4 py-3 ${CARD}`}>
          <Icon name="shield-off" size={22} color="strength" />
          <RowText title={t("profile.blockingOff")} note={t(`profile.${missing}Note`)} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(`profile.${missing}Label`)}
            hitSlop={6}
            onPress={() => void requestPermission[missing]()}
            className="min-h-9 justify-center rounded-full bg-ink px-4 active:opacity-80"
          >
            <Text className={`text-on-ink ${TYPE.label}`}>{t("profile.allow")}</Text>
          </Pressable>
        </View>
      ) : null}
      <View className={CARD}>
        <View className="flex-row px-4 pt-3.5">
          {missing ? (
            <RowText title={t("profile.appsToBlock")} />
          ) : (
            <RowText title={lockedText} note={t(onBreak ? "profile.tapToSeeBreak" : "profile.tapToUnlock")} />
          )}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, paddingHorizontal: 8, paddingTop: 12, paddingBottom: 14 }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("apps.addLabel")}
            onPress={() => router.navigate("/apps")}
            className="items-center gap-2 active:opacity-70"
            style={{ width: APP_WIDTH }}
          >
            <View className="h-[52px] w-[52px] items-center justify-center rounded-[15px] border-2 border-dashed border-line-deep">
              <Icon name="plus" color="ink-soft" />
            </View>
            <Text className={`text-ink-soft ${TYPE.label}`}>{t("apps.add")}</Text>
          </Pressable>
          {locked.map((app) => (
            <MotionView
              key={app.id}
              entering={fresh.includes(app.id) ? pop(0) : undefined}
              layout={LinearTransition.duration(220)}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  onBreak ? `${app.name}, ${t("home.showsBreak")}` : t("profile.unlockApp", { app: app.name })
                }
                // Without the permission nothing is blocked, so there is nothing to spend coins on.
                disabled={missing !== undefined}
                onPress={() =>
                  router.navigate({
                    pathname: onBreak ? "/unlocked" : "/buy",
                    params: { app: app.name, package: app.id },
                  })
                }
                className="items-center gap-2 active:opacity-70"
                style={{ width: APP_WIDTH }}
              >
                <View>
                  <AppIcon app={app} size={52} />
                  {missing || onBreak ? null : (
                    <View className="absolute -bottom-1.5 -right-1.5 h-[22px] w-[22px] items-center justify-center rounded-full border-2 border-card bg-ink">
                      <Icon name="lock" size={10} color="on-ink" />
                    </View>
                  )}
                </View>
                <Text numberOfLines={1} className={`text-ink-soft ${TYPE.label}`}>
                  {app.name}
                </Text>
              </Pressable>
            </MotionView>
          ))}
        </ScrollView>
        {offered.map((app) => (
          <View key={app.id} className="border-t border-line px-4">
            <LockRow app={app} fresh={fresh.includes(app.id)} onLock={lock} />
          </View>
        ))}
      </View>
    </>
  );
}

function Bedtime() {
  const { t } = useTranslation();
  const language = useLanguage();
  const { bedtimeMode, setBedtimeMode } = useSettings();
  return (
    <SwitchRow
      icon="night"
      title={t("profile.bedtime")}
      note={t("profile.bedtimeNote", {
        from: hourText(BEDTIME.from, language),
        to: hourText(BEDTIME.to, language),
      })}
      on={bedtimeMode}
      onChange={setBedtimeMode}
    />
  );
}

function NotificationsRow() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate("/notifications")}
      className={`active:opacity-70 ${CARD}`}
    >
      <Row first>
        <Icon name="bell" size={22} />
        <RowText title={t("reminders.title")} note={t("reminders.rowNote")} />
        <Icon name="arrow-right" color="ink-soft" />
      </Row>
    </Pressable>
  );
}

function WeekRow() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data } = useWeek();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate("/week")}
      className={`active:opacity-70 ${CARD}`}
    >
      <Row first>
        <Icon name="week" size={22} />
        <RowText title={t("week.title")} note={t(data?.week === null ? "week.firstCard" : "week.rowNote")} />
        <Icon name="arrow-right" color="ink-soft" />
      </Row>
    </Pressable>
  );
}

const LOOKS: Array<{ id: Appearance; icon: IconName }> = [
  { id: "system", icon: "smartphone" },
  { id: "light", icon: "sun" },
  { id: "dark", icon: "moon" },
];

function Look() {
  const { t } = useTranslation();
  const { appearance, setAppearance } = useSettings();
  const options = LOOKS.map(({ id, icon }) => ({ id, icon, label: t(`profile.${id}`) }));
  return (
    <Segmented
      label={t("profile.appearance")}
      options={options}
      value={appearance}
      onChange={setAppearance}
    />
  );
}

const THUMB = { width: 56, height: 84 };

function Backgrounds() {
  const { t } = useTranslation();
  const { background, setBackground } = useSettings();
  return (
    <View className="gap-3 px-1 py-2">
      <View>
        <Text className={`text-ink ${TYPE.title}`}>{t("profile.background")}</Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>{t("profile.backgroundNote")}</Text>
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("profile.background")}
        className="flex-row justify-between"
      >
        {BACKGROUNDS.map((id) => {
          const selected = id === background;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityLabel={t(`profile.${id}`)}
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
                {t(`profile.${id}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** The licence of the animated emoji asks for this. */
function EmojiCredit() {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void Linking.openURL("https://creativecommons.org/licenses/by/4.0/")}
      className="min-h-12 justify-center active:opacity-60"
    >
      <Text className={`text-center text-ink-soft ${TYPE.note}`}>{t("profile.emojiCredit")}</Text>
    </Pressable>
  );
}

/** Sets the water goal and the gym plan. It is read and changed only on this phone. */
function BodyRow() {
  const { t } = useTranslation();
  const router = useRouter();
  const { gym, glassMl, waterLiters } = useSettings();
  const { liters } = waterGoal(gym?.weight, glassMl, waterLiters);
  return (
    <View className={`overflow-hidden ${CARD}`}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/body")}
        className="active:opacity-70"
      >
        <Row first>
          <Icon name="gym" size={22} />
          <RowText
            title={t("profile.body")}
            note={
              gym
                ? `${gym.weight} ${t("units.kg")}, ${gym.height} ${t("units.cm")}, ${t("units.liters", { liters })}`
                : t("profile.bodyEmpty")
            }
          />
          <Icon name="arrow-right" color="ink-soft" />
        </Row>
      </Pressable>
    </View>
  );
}

function HowItWorksRow() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate("/how-it-works")}
      className={`active:opacity-70 ${CARD}`}
    >
      <Row first>
        <Icon name="quiz" size={22} />
        <RowText title={t("practice.replay")} note={t("practice.note")} />
        <Icon name="arrow-right" color="ink-soft" />
      </Row>
    </Pressable>
  );
}

function AboutRow() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate("/about")}
      className={`active:opacity-70 ${CARD}`}
    >
      <Row first>
        <CatHead size={28} />
        <RowText title={t("about.title")} note={t("about.rowNote")} />
        <Icon name="arrow-right" color="ink-soft" />
      </Row>
    </Pressable>
  );
}

function LanguageRow() {
  const { t } = useTranslation();
  const language = useLanguage();
  const [picking, setPicking] = useState(false);
  return (
    <View className={`overflow-hidden ${CARD}`}>
      <Pressable accessibilityRole="button" onPress={() => setPicking(true)} className="active:opacity-70">
        <Row first>
          <Icon name="language" size={22} />
          <RowText title={t("language.title")} note={LANGUAGES[language].name} />
          <Icon name="arrow-right" color="ink-soft" />
        </Row>
      </Pressable>
      {picking ? <AppLanguageSheet onClose={() => setPicking(false)} /> : null}
    </View>
  );
}

function Laptops({ me: { laptops, agent } }: { me: Me }) {
  const { t } = useTranslation();
  const router = useRouter();
  const unpair = useUnpair();
  const confirmRemove = ({ id, name }: Me["laptops"][number]) =>
    ask({
      title: t("profile.removeTitle", { name }),
      text: t("profile.removeText"),
      stay: t("common.cancel"),
      go: t("common.remove"),
      onGo: () => unpair.mutate(id),
    });
  return (
    <View className={`overflow-hidden ${CARD}`}>
      {laptops.map((laptop, index) => {
        const working = agent.working && agent.laptop === laptop.name;
        return (
          <Row key={laptop.id} first={index === 0}>
            <Icon name="laptop" size={22} />
            <RowText title={laptop.name} note={t(working ? "profile.aiWorking" : "profile.aiIdle")} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("profile.removeLaptop", { name: laptop.name })}
              hitSlop={16}
              disabled={unpair.isPending}
              onPress={() => confirmRemove(laptop)}
              className="active:opacity-70"
            >
              <Text className={`text-bad ${TYPE.label}`}>{t("common.remove")}</Text>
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
            title={t(laptops.length === 0 ? "profile.pairFirst" : "profile.pairAnother")}
            note={t("profile.pairNote")}
          />
          <Icon name="arrow-right" color="ink-soft" />
        </Row>
      </Pressable>
      {unpair.isError ? (
        <View className="px-4 pb-4">
          <ErrorText>{messageOf(unpair.error, t)}</ErrorText>
        </View>
      ) : null}
    </View>
  );
}

export default function ProfileScreen() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const { data } = useMe();
  const reset = useSettings((settings) => settings.reset);

  const confirmSignOut = () => {
    ask({
      title: t("profile.signOutTitle"),
      text: t("profile.signOutText"),
      stay: t("common.cancel"),
      go: t("profile.signOut"),
      onGo: async () => {
        stopBlocker();
        reset();
        useReadingProgress.getState().reset();
        useTries.getState().reset();
        client.clear();
        await signOut();
      },
      pose: { arm: "wave", eyes: "wink" },
    });
  };

  return (
    <TabPage top={0} statusBar={data && (data.streak > 0 ? "bg-streak" : "bg-sand")}>
      <MeGate>
        {(me) => (
          <>
            <Streak me={me} />
            <Coins balances={me.balances} />
            <WeekRow />
            <BlockedApps />
            <BodyRow />
            <Bedtime />
            <NotificationsRow />
            <Laptops me={me} />
            <HowItWorksRow />
            <AboutRow />
            <LanguageRow />
            <Look />
            <Backgrounds />
            <Button title={t("profile.signOut")} kind="quiet" onPress={confirmSignOut} />
            <EmojiCredit />
          </>
        )}
      </MeGate>
    </TabPage>
  );
}
