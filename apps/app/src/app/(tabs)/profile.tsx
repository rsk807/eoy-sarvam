import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";

import { AgentDot } from "@/agent-dot";
import { STREAK_SAVER_HOUR, useAlertSettings } from "@/alert-settings";
import { readPermissions, requestPermission, stopBlocker } from "@/blocker";
import type { Permissions } from "@/blocker";
import { CARD, LogoTile, TYPE } from "@/design";
import { forgetUser } from "@/forget";
import { messageOf, useUnpair } from "@/me";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { signOut } from "@/passkeys";
import { APPS, useSettings } from "@/settings";
import { TabPage } from "@/tab-bar";
import { ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";
import { litersText, useWaterToday } from "@/water";

function SmallPill({ label, title, onPress }: { label: string; title: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      onPress={onPress}
      className="rounded-full border border-line bg-sand px-2 py-1 active:opacity-70"
    >
      <Text className={`text-ink ${TYPE.label}`}>{title}</Text>
    </Pressable>
  );
}

function LaptopCard({ laptop, working }: { laptop: Me["laptops"][number]; working: boolean }) {
  const router = useRouter();
  const unpair = useUnpair();
  const confirm = () => {
    Alert.alert(`Unpair ${laptop.name}?`, "Your phone will no longer know when its agent works.", [
      { text: "Cancel", style: "cancel" },
      { text: "Unpair", style: "destructive", onPress: () => unpair.mutate(laptop.id) },
    ]);
  };
  return (
    <View className={`gap-2 p-3 ${CARD}`}>
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1 flex-row items-center gap-2">
          <AgentDot working={working} size={10} />
          <Text numberOfLines={1} className={`flex-1 text-ink ${TYPE.title}`}>
            {laptop.name}
          </Text>
        </View>
        <SmallPill
          label={`Pair ${laptop.name} again`}
          title="Re-pair"
          onPress={() => router.navigate("/setup/pair")}
        />
      </View>
      <View className="min-h-[37px] flex-row items-center justify-between gap-2 border-t border-line pt-2">
        <Text className={`flex-1 text-ink ${TYPE.body}`}>{working ? "Agent working" : "Agent idle"}</Text>
        <SmallPill label={`Unpair ${laptop.name}`} title="Unpair" onPress={confirm} />
      </View>
      {unpair.isError ? <ErrorText>{messageOf(unpair.error)}</ErrorText> : null}
    </View>
  );
}

function NoLaptopCard() {
  const router = useRouter();
  return (
    <View className={`flex-row items-center justify-between gap-2 p-3 ${CARD}`}>
      <View className="flex-1 flex-row items-center gap-2">
        <AgentDot working={false} size={10} />
        <Text className={`text-ink ${TYPE.title}`}>No laptop paired</Text>
      </View>
      <SmallPill label="Pair a laptop" title="Pair" onPress={() => router.navigate("/setup/pair")} />
    </View>
  );
}

function Row({
  icon,
  color,
  title,
  onPress,
  children,
}: {
  icon: IconName;
  color: string;
  title: string;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[48px] flex-row items-center justify-between gap-2 border-b border-line p-3 active:bg-sand"
    >
      <View className="flex-row items-center gap-2">
        <Icon name={icon} color={color} />
        <Text className={`text-ink ${TYPE.body}`}>{title}</Text>
      </View>
      <View className="flex-1 flex-row items-center justify-end gap-1">
        {children}
        <Icon name="chevron-right" color="#5A6070" />
      </View>
    </Pressable>
  );
}

function RowNote({ children, code = false }: { children: string; code?: boolean }) {
  return (
    <Text numberOfLines={1} className={`shrink text-ink-soft ${code ? TYPE.code : TYPE.note}`}>
      {children}
    </Text>
  );
}

const PERMISSIONS: Array<keyof Permissions> = ["usage", "overlay", "notifications", "alarms", "battery"];

function PermissionsRow() {
  // Most of these are changed in Android's settings, which report nothing back. So keep checking.
  const { data: granted } = useQuery({
    queryKey: ["permissions"],
    queryFn: readPermissions,
    refetchInterval: 1500,
  });
  const missing = granted && PERMISSIONS.filter((id) => !granted[id]);
  const next = missing?.[0];
  const fix = useMutation({
    mutationFn: async () => (next === undefined ? Linking.openSettings() : requestPermission[next]()),
  });
  const complete = missing?.length === 0;
  return (
    <>
      <Row
        icon={missing === undefined || complete ? "circle-check" : "circle-alert"}
        color={complete ? "#15803D" : missing === undefined ? "#5A6070" : "#B45309"}
        title="Permissions"
        onPress={() => fix.mutate()}
      >
        {missing === undefined ? null : (
          <View className={`rounded-full px-2 py-0.5 ${complete ? "bg-health-soft" : "bg-strength-soft"}`}>
            <Text className={`font-code text-[12px] leading-4 ${complete ? "text-good" : "text-strength"}`}>
              {PERMISSIONS.length - missing.length} / {PERMISSIONS.length}
            </Text>
          </View>
        )}
      </Row>
      {fix.isError ? (
        <ErrorText>Could not open the settings. Open them on your phone instead.</ErrorText>
      ) : null}
    </>
  );
}

function SettingsList({ glasses }: { glasses: number }) {
  const router = useRouter();
  const { unguarded, gym, family } = useSettings();
  const streakSaver = useAlertSettings((alerts) => alerts.streakSaver);
  const { targetMl } = useWaterToday(glasses);
  const guarded = APPS.filter(({ id }) => !unguarded.includes(id)).length;
  return (
    <View className={`overflow-hidden ${CARD}`}>
      <PermissionsRow />
      <Row
        icon="bell"
        color="#2F54EB"
        title="Notifications & Alerts"
        onPress={() => router.navigate("/settings/notifications")}
      >
        <View className="rounded-full bg-sand px-2 py-0.5">
          <Text className={`text-ink-soft ${TYPE.label}`}>
            {streakSaver ? `${STREAK_SAVER_HOUR - 12} PM streak` : "Streak off"}
          </Text>
        </View>
      </Row>
      <Row
        icon="shield"
        color="#2F54EB"
        title="Guarded Apps"
        onPress={() => router.navigate("/settings/apps")}
      >
        <RowNote>{guarded === 0 ? "None" : `${guarded} active`}</RowNote>
      </Row>
      <Row
        icon="dumbbell"
        color="#D97706"
        title="Gym & Water Goal"
        onPress={() => router.navigate("/settings/gym")}
      >
        <RowNote code>{`${gym ? `${gym.weight} kg · ` : ""}${litersText(targetMl)}`}</RowNote>
      </Row>
      <Row
        icon="users"
        color="#6D28D9"
        title="Family Contacts"
        onPress={() => router.navigate("/settings/family")}
      >
        <RowNote>
          {family.length === 0 ? "Not set" : family.map(({ name }) => name.split(" ")[0]).join(", ")}
        </RowNote>
      </Row>
      <View accessible className="flex-row items-center justify-between gap-2 p-3">
        <View className="flex-row items-center gap-2">
          <Icon name="languages" color="#2F54EB" />
          <Text className={`text-ink ${TYPE.body}`}>Language</Text>
        </View>
        <RowNote>English</RowNote>
      </View>
    </View>
  );
}

function SignOutButton() {
  const client = useQueryClient();
  const leave = useMutation({
    mutationFn: async () => {
      stopBlocker();
      await forgetUser();
      client.clear();
      await signOut();
    },
  });
  const confirm = () => {
    Alert.alert(
      "Sign out?",
      "Your coins and streak are kept. The to-dos and settings on this phone are removed. Use your passkey to sign in again.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Sign out", style: "destructive", onPress: () => leave.mutate() },
      ],
    );
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        disabled={leave.isPending}
        onPress={confirm}
        className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-[20px] border border-line bg-card p-3 active:opacity-70"
      >
        <Icon name="log-out" color="#DC2626" />
        <Text className={`text-bad ${TYPE.labelLarge}`}>Sign Out</Text>
      </Pressable>
      {leave.isError ? <ErrorText>Could not sign out. Try again.</ErrorText> : null}
    </>
  );
}

function Profile({ me }: { me: Me }) {
  return (
    <>
      <View className={`flex-row items-center gap-3 p-3 ${CARD}`}>
        <LogoTile size={52} radius={16} />
        <View className="flex-1 gap-1">
          <Text accessibilityRole="header" numberOfLines={1} className={`text-ink ${TYPE.headline}`}>
            @{me.username}
          </Text>
          <View className="flex-row items-center gap-1 self-start rounded-full bg-health-soft px-2 py-0.5">
            <Icon name="shield-check" size={14} color="#15803D" />
            <Text className={`text-good ${TYPE.label}`}>Passkey Active</Text>
          </View>
        </View>
      </View>
      {me.laptops.length === 0 ? <NoLaptopCard /> : null}
      {me.laptops.map((laptop) => (
        <LaptopCard
          key={laptop.id}
          laptop={laptop}
          working={me.agent.working && me.agent.laptop === laptop.name}
        />
      ))}
      <SettingsList glasses={me.water.glasses} />
      <SignOutButton />
    </>
  );
}

export default function ProfileScreen() {
  return (
    <TabPage top={16}>
      <MeGate>{(me) => <Profile me={me} />}</MeGate>
    </TabPage>
  );
}
