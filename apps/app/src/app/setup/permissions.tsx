import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import type { ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";

import { readPermissions, requestPermission } from "@/blocker";
import type { Permissions } from "@/blocker";
import { messageOf } from "@/me";
import { useSession } from "@/session";
import { LogoTile, RAISED, SetupPage, StepHeader, TYPE } from "@/setup";
import { Button, ErrorText, Icon } from "@/ui";

type Permission = {
  id: keyof Permissions;
  title: string;
  text: string;
  icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
  recommended?: boolean;
};

const ROWS: Array<Permission> = [
  { id: "usage", title: "Usage Access", text: "Detects guarded app launches", icon: "chart-line-variant" },
  {
    id: "overlay",
    title: "Display Over Other Apps",
    text: "Shows focus shield overlay",
    icon: "layers-outline",
  },
  {
    id: "notifications",
    title: "Notifications",
    text: "Agent & unlock timer alerts",
    icon: "bell-ring-outline",
  },
  {
    id: "battery",
    title: "Battery Optimization",
    text: "Keeps shield alive in background",
    icon: "battery-plus-outline",
    recommended: true,
  },
];

function PermissionCard({
  row,
  granted,
  onEnable,
}: {
  row: Permission;
  granted: boolean;
  onEnable: () => void;
}) {
  const look = granted
    ? { soft: "bg-good-soft", color: "#15803D" }
    : row.recommended
      ? { soft: "bg-strength-soft", color: "#B45309" }
      : { soft: "bg-sand", color: "#111318" };
  return (
    <View className={`flex-row items-center justify-between gap-3 p-4 ${RAISED}`}>
      <View className="flex-1 flex-row items-center gap-3">
        <View className={`h-10 w-10 items-center justify-center rounded-2xl ${look.soft}`}>
          {row.id === "usage" ? (
            <Icon name="query-stats" color={look.color} />
          ) : (
            <MaterialCommunityIcons name={row.icon} size={20} color={look.color} />
          )}
        </View>
        <View className="flex-1 gap-1">
          <View className="flex-row flex-wrap items-center gap-1">
            <Text className={`text-ink ${TYPE.title}`}>{row.title}</Text>
            {row.recommended ? (
              <View className="rounded-full bg-strength-soft px-2 py-1">
                <Text className={`text-ink ${TYPE.label}`}>Recommended</Text>
              </View>
            ) : null}
          </View>
          <Text className={`text-ink-soft ${TYPE.note}`}>{row.text}</Text>
        </View>
      </View>
      {granted ? (
        <View className="flex-row items-center gap-1 rounded-full bg-good-soft px-3 py-1">
          <Icon name="check-circle" size={14} color="#15803D" />
          <Text className={`text-good ${TYPE.label}`}>Granted</Text>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Enable ${row.title}`}
          hitSlop={8}
          onPress={onEnable}
          className="min-h-[36px] items-center justify-center rounded-full border border-b-2 border-night bg-ink px-4 py-1 active:opacity-80"
        >
          <Text className={`text-white ${TYPE.label}`}>Enable</Text>
        </Pressable>
      )}
    </View>
  );
}

export default function PermissionsScreen() {
  const router = useRouter();
  // Usage access and overlay are changed in Android's settings, which report nothing back. So keep checking.
  const { data: granted } = useQuery({
    queryKey: ["permissions"],
    queryFn: readPermissions,
    refetchInterval: 1500,
  });
  const request = useMutation({ mutationFn: async (id: keyof Permissions) => requestPermission[id]() });
  const ready = granted?.usage === true && granted.overlay;
  const asked = request.variables;
  const stuck = (asked === "usage" || asked === "overlay") && granted?.[asked] === false;

  return (
    <SetupPage>
      <StepHeader step={1} onBack={() => void useSession.getState().signOut()} />
      <View className="items-center gap-2 pt-1">
        <LogoTile size={64} radius={20} />
        <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
          Guard your focus
        </Text>
        <Text className={`max-w-[300px] text-center text-ink-soft ${TYPE.note}`}>
          Grant Android permissions so your shield stays rock solid while your agent works.
        </Text>
      </View>
      <View className="gap-3">
        {ROWS.map((row) => (
          <PermissionCard
            key={row.id}
            row={row}
            granted={granted?.[row.id] === true}
            onEnable={() => request.mutate(row.id)}
          />
        ))}
        {stuck ? (
          <Text className={`text-ink-soft ${TYPE.note}`}>
            Is the switch greyed out? Open Android Settings, then Apps, then this app. Tap the three dots and
            choose “Allow restricted settings”.
          </Text>
        ) : null}
        {request.isError ? <ErrorText>{messageOf(request.error)}</ErrorText> : null}
      </View>
      <View className="py-2">
        <Button title="Continue" disabled={!ready} onPress={() => router.push("/setup/pair")} />
      </View>
    </SetupPage>
  );
}
