import { useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";

import { requestPermission } from "@/blocker";
import { minutesText, pickTime } from "@/clock-time";
import { BackButton, CARD, TYPE, useGoBack } from "@/design";
import { openChannelSettings, useOnTime, useReminderAccess } from "@/notifications";
import { NIGHT, REMINDER_KINDS, TODOS_AT, streakTime } from "@/reminders";
import type { ReminderKind } from "@/reminders";
import { SectionTitle } from "@/section-title";
import { useLanguage, useSettings } from "@/settings";
import { SwitchRow } from "@/switch-row";
import { COINS, ErrorText, Icon, SafeArea, SmallButton } from "@/ui";
import type { IconName } from "@/ui";
import { GlassSizeRow, WaterTiming, useIntervalText } from "@/water-settings";

const LOOKS: Record<ReminderKind, { icon: IconName; coin: keyof typeof COINS }> = {
  streak: { icon: "flame", coin: "strength" },
  water: { icon: "droplet", coin: "health" },
  todos: { icon: "list-todo", coin: "mind" },
};

function Card({ children }: { children: ReactNode }) {
  return <View className={`overflow-hidden ${CARD}`}>{children}</View>;
}

/** Android can hold back all notifications, or only the reminders. */
function Blocked() {
  const { t } = useTranslation();
  const { data: access, refetch } = useReminderAccess();
  if (access === undefined || access === "allowed") {
    return null;
  }
  const denied = access === "denied";
  const fix = async () => {
    await (denied ? requestPermission.notifications() : openChannelSettings());
    await refetch();
  };
  return (
    <View className={`mb-3 gap-3 p-4 ${CARD}`}>
      <View className="flex-row items-center gap-3">
        <Icon name="bell-off" size={22} color="strength" />
        <View className="flex-1">
          <Text className={`text-ink ${TYPE.title}`}>
            {t(denied ? "reminders.deniedTitle" : "reminders.channelOffTitle")}
          </Text>
          <Text className={`text-ink-soft ${TYPE.note}`}>{t("reminders.deniedNote")}</Text>
        </View>
      </View>
      <SmallButton title={t(denied ? "profile.allow" : "common.openSettings")} onPress={() => void fix()} />
    </View>
  );
}

/** Android only shows a reminder at the exact time when someone allows it. */
function Late() {
  const { t } = useTranslation();
  const { data: onTime, refetch } = useOnTime();
  if (onTime !== false) {
    return null;
  }
  const fix = async () => {
    await requestPermission.alarms();
    await refetch();
  };
  return (
    <View className="gap-3">
      <Text className={`text-ink-soft ${TYPE.note}`}>{t("reminders.late")}</Text>
      <SmallButton title={t("reminders.onTime")} icon="alarm-clock" outline onPress={() => void fix()} />
    </View>
  );
}

function ReminderRow({ kind }: { kind: ReminderKind }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const { reminders, setReminder, quietHours, waterTimer } = useSettings();
  const intervalText = useIntervalText();
  const { icon, coin } = LOOKS[kind];
  const notes = {
    streak: t("reminders.streakWhen", {
      time: minutesText(streakTime(quietHours) ?? streakTime(NIGHT) ?? 0, language),
    }),
    water: waterTimer.on
      ? t("reminders.waterEvery", { time: intervalText(waterTimer.minutes) })
      : t("reminders.waterWhen"),
    todos: t("reminders.todosWhen", { time: minutesText(TODOS_AT, language) }),
  };
  return (
    <SwitchRow
      inCard
      icon={icon}
      tile={COINS[coin]}
      title={t(`reminders.${kind}`)}
      note={notes[kind]}
      on={reminders[kind]}
      onChange={(on) => setReminder(kind, on)}
    />
  );
}

function TimeField({
  label,
  minutes,
  onPick,
}: {
  label: string;
  minutes: number;
  onPick: (minutes: number) => void;
}) {
  const language = useLanguage();
  const time = minutesText(minutes, language);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${time}`}
      onPress={() => pickTime(minutes, onPick)}
      className="min-h-12 flex-1 flex-row flex-wrap content-center items-center justify-between gap-x-2 rounded-2xl bg-sand px-4 py-2 active:opacity-70"
    >
      <Text className={`text-ink-soft ${TYPE.note}`}>{label}</Text>
      <Text className={`text-ink ${TYPE.title}`}>{time}</Text>
    </Pressable>
  );
}

function BreakWarning() {
  const { t } = useTranslation();
  const { breakWarning, setBreakWarning } = useSettings();
  return (
    <Card>
      <SwitchRow
        inCard
        icon="hourglass"
        tile={{ color: "ink", soft: "bg-sand" }}
        title={t("reminders.breakWarning")}
        note={t("reminders.breakWarningNote")}
        on={breakWarning}
        onChange={setBreakWarning}
      />
    </Card>
  );
}

function AgentAlert() {
  const { t } = useTranslation();
  const { agentAlert, setAgentAlert } = useSettings();
  return (
    <Card>
      <SwitchRow
        inCard
        icon="laptop"
        tile={{ color: "ink", soft: "bg-sand" }}
        title={t("reminders.agent")}
        note={t("reminders.agentNote")}
        on={agentAlert}
        onChange={setAgentAlert}
      />
    </Card>
  );
}

function QuietHours() {
  const { t } = useTranslation();
  const { quietHours, setQuietHours } = useSettings();
  const [same, setSame] = useState(false);
  const change = (part: { from: number } | { to: number }) => {
    const changed = { ...quietHours, ...part };
    setSame(changed.from === changed.to);
    if (changed.from !== changed.to) {
      setQuietHours(changed);
    }
  };
  return (
    <Card>
      <SwitchRow
        inCard
        icon="moon"
        tile={{ color: "ink", soft: "bg-sand" }}
        title={t("reminders.quietTitle")}
        note={t("reminders.quietNote")}
        on={quietHours.on}
        onChange={(on) => setQuietHours({ ...quietHours, on })}
      />
      {quietHours.on ? (
        <View className="gap-2 px-4 pb-4">
          <View className="flex-row gap-2">
            <TimeField
              label={t("reminders.from")}
              minutes={quietHours.from}
              onPick={(from) => change({ from })}
            />
            <TimeField label={t("reminders.to")} minutes={quietHours.to} onPick={(to) => change({ to })} />
          </View>
          {same ? <ErrorText>{t("reminders.sameTime")}</ErrorText> : null}
        </View>
      ) : null}
    </Card>
  );
}

export default function NotificationsScreen() {
  const { t } = useTranslation();
  const reminders = useSettings((settings) => settings.reminders);
  const goBack = useGoBack();
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="px-5 py-3">
        <BackButton onPress={goBack} />
      </View>
      <ScrollView
        contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 }}
      >
        <Text accessibilityRole="header" className={`pb-3 text-ink ${TYPE.headlineLarge}`}>
          {t("reminders.title")}
        </Text>
        <Blocked />
        <SectionTitle title={t("reminders.section")} />
        <Card>
          {REMINDER_KINDS.map((kind, index) => (
            <View key={kind} className={index > 0 ? "border-t border-line" : ""}>
              <ReminderRow kind={kind} />
              {kind === "water" && reminders.water ? <WaterTiming /> : null}
              {kind === "water" ? <GlassSizeRow /> : null}
            </View>
          ))}
        </Card>
        <Late />
        <View className="pt-3">
          <SectionTitle title={t("reminders.breaks")} />
        </View>
        <BreakWarning />
        <View className="pt-3">
          <SectionTitle title={t("reminders.laptop")} />
        </View>
        <AgentAlert />
        <View className="pt-3">
          <SectionTitle title={t("reminders.quietHours")} />
        </View>
        <QuietHours />
      </ScrollView>
    </SafeArea>
  );
}
