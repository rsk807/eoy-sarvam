import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import {
  HYDRATION_EVERY_HOURS,
  QUIET_HOURS,
  STREAK_SAVER_HOUR,
  restoreNudges,
  useAlertSettings,
} from "@/alert-settings";
import type { AlertSetting } from "@/alert-settings";
import { requestPermission } from "@/blocker";
import { CARD, Page, PageHeader, TYPE, Toggle } from "@/design";
import { messageOf } from "@/me";
import { reminderPermissions } from "@/reminders";
import { Button, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";

const hourText = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;

function PermissionRow({
  icon,
  text,
  allowed,
  right,
  onAllow,
}: {
  icon: IconName;
  text: string;
  allowed: boolean;
  /** Shown when it is allowed. */
  right: ReactNode;
  onAllow: () => void;
}) {
  return (
    <View className="flex-row items-center justify-between gap-2">
      <View className="flex-1 flex-row items-center gap-2">
        <Icon name={icon} color={allowed ? "#0D9488" : "#B45309"} />
        <Text className="flex-1 font-title text-[15px] leading-[22px] text-ink">{text}</Text>
      </View>
      {allowed ? (
        right
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Allow. ${text}`}
          hitSlop={11}
          onPress={onAllow}
          className="rounded-full bg-ink px-3 py-1 active:opacity-70"
        >
          <Text className={`text-white ${TYPE.label}`}>Allow</Text>
        </Pressable>
      )}
    </View>
  );
}

function PermissionCard() {
  const permissions = useQuery({ queryKey: ["reminder-permissions"], queryFn: reminderPermissions });
  const allow = useMutation({
    mutationFn: async (permission: "notifications" | "alarms") => {
      await requestPermission[permission]();
      await restoreNudges();
    },
    onSettled: () => permissions.refetch(),
  });
  if (permissions.isPending) {
    return <View className="h-[88px] rounded-[20px] border border-line bg-sand" />;
  }
  if (permissions.isError || allow.isError) {
    return (
      <View className={`gap-3 p-3 ${CARD}`}>
        <ErrorText>{"Couldn't check what your phone allows."}</ErrorText>
        <Button
          title="Try again"
          kind="secondary"
          onPress={() => {
            allow.reset();
            void permissions.refetch();
          }}
        />
      </View>
    );
  }
  const { notifications, alarms } = permissions.data;
  const good = notifications && alarms;
  return (
    <View
      className={`gap-2 rounded-[20px] border p-3 ${good ? "border-health/30 bg-health-soft" : "border-strength/30 bg-strength-soft"}`}
    >
      <PermissionRow
        icon="bell-ring"
        text={`Notifications: ${notifications ? "Enabled" : "Off"}`}
        allowed={notifications}
        right={
          <View className="rounded-full bg-card px-2 py-0.5">
            <Text className="font-code text-[11px] leading-4 text-good">Active</Text>
          </View>
        }
        onAllow={() => allow.mutate("notifications")}
      />
      <View className={`border-t pt-2 ${good ? "border-health/20" : "border-strength/20"}`}>
        <PermissionRow
          icon="alarm-clock-check"
          text={`Alarms & Exact Reminders: ${alarms ? "Allowed" : "Off"}`}
          allowed={alarms}
          right={<Icon name="circle-check" size={18} color="#0D9488" />}
          onAllow={() => allow.mutate("alarms")}
        />
      </View>
    </View>
  );
}

function SettingRow({
  title,
  text,
  code = false,
  last = false,
  children,
}: {
  title: string;
  text: string;
  /** For text that is mostly a time. */
  code?: boolean;
  last?: boolean;
  children: ReactNode;
}) {
  return (
    <View
      className={`flex-row items-center justify-between gap-2 px-3 py-4 ${last ? "" : "border-b border-line"}`}
    >
      <View className="flex-1">
        <Text className={`text-ink ${TYPE.title}`}>{title}</Text>
        <Text className={`text-ink-soft ${code ? "font-code-soft text-[13px] leading-[18px]" : TYPE.note}`}>
          {text}
        </Text>
      </View>
      {children}
    </View>
  );
}

export default function NotificationSettingsScreen() {
  const router = useRouter();
  const settings = useAlertSettings();
  const change = useMutation({
    mutationFn: ({ key, value }: { key: AlertSetting; value: boolean }) => settings.change(key, value),
  });
  const toggle = (key: AlertSetting, label: string) => (
    <Toggle
      label={label}
      value={settings[key]}
      onChange={(value) => {
        // One change at a time, so two quick taps cannot plan the same reminders twice.
        if (!change.isPending) {
          change.mutate({ key, value });
        }
      }}
    />
  );

  return (
    <Page padding={16}>
      <PageHeader size="small" title="Alert & Notification Settings" />
      <PermissionCard />
      <View className={`overflow-hidden ${CARD}`}>
        <SettingRow title="Priority Alarm Sound" text="Your phone's notification sound">
          {toggle("alarmSound", "Priority Alarm Sound")}
        </SettingRow>
        <SettingRow title="Daily Streak-Saver Alert" text={`Daily at ${STREAK_SAVER_HOUR - 12}:00 PM`} code>
          {toggle("streakSaver", "Daily Streak-Saver Alert")}
        </SettingRow>
        <SettingRow title="Hydration Nudge" text={`Every ${HYDRATION_EVERY_HOURS} hours`}>
          <View className="rounded-full bg-health-soft px-2 py-1">
            <Text className={`text-good ${TYPE.label}`}>{HYDRATION_EVERY_HOURS}h</Text>
          </View>
          {toggle("hydration", "Hydration Nudge")}
        </SettingRow>
        <SettingRow
          title="Quiet Hours"
          text={`${hourText(QUIET_HOURS.from)} to ${hourText(QUIET_HOURS.to)} · Alarms pass`}
          code
        >
          {toggle("quietHours", "Quiet Hours")}
        </SettingRow>
        <SettingRow title="Laptop Agent Finish Alerts" text="Not ready yet. See it on Home for now" last>
          <View className="rounded-full bg-sand px-2 py-1">
            <Text className={`text-ink-soft ${TYPE.label}`}>Later</Text>
          </View>
        </SettingRow>
      </View>
      {change.isError ? <ErrorText>{messageOf(change.error)}</ErrorText> : null}
      <View className="flex-1 justify-end pb-2">
        <Button
          title="View Notification Center"
          kind="secondary"
          onPress={() => router.navigate("/notifications")}
        />
      </View>
    </Page>
  );
}
