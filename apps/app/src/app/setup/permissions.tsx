import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ScrollView, Text, View } from "react-native";

import { readPermissions, requestPermission } from "@/blocker";
import type { Permissions } from "@/blocker";
import { useMe } from "@/me";
import { useSettings } from "@/settings";
import { Button, Card, Heading, IconTile, Logo, Pill, SafeArea, SmallButton } from "@/ui";
import type { IconName } from "@/ui";

const ROWS: Array<{ id: keyof Permissions; title: string; text: string; icon: IconName }> = [
  {
    id: "usage",
    title: "Usage access",
    text: "Notices when a blocked app opens",
    icon: "query-stats",
  },
  {
    id: "overlay",
    title: "Display over other apps",
    text: "Covers the app you opened",
    icon: "layers",
  },
  {
    id: "notifications",
    title: "Notifications",
    text: "Shows that blocking is on",
    icon: "notifications-active",
  },
  {
    id: "battery",
    title: "Ignore battery limits",
    text: "Stops Android from closing the blocker",
    icon: "battery-saver",
  },
];

export default function PermissionsScreen() {
  const router = useRouter();
  const { finishOnboarding, onboarded } = useSettings();
  const { data: me } = useMe();
  // Usage access and overlay are changed in Android's settings, which report nothing back. So keep checking.
  const { data: granted } = useQuery({
    queryKey: ["permissions"],
    queryFn: readPermissions,
    refetchInterval: 1500,
  });
  const ready = granted?.usage === true && granted.overlay;

  const finish = () => {
    finishOnboarding();
    if (me?.laptops.length === 0) {
      router.push("/setup/pair");
    }
  };

  return (
    <SafeArea className="flex-1 bg-canvas">
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 20, gap: 12 }}>
        <View className="items-center gap-3 py-6">
          <Logo size={60} />
          <Heading className="text-center">Turn on the block</Heading>
          <Text className="text-center font-body text-base text-ink-soft">
            Android asks for each of these separately. The first two are needed.
          </Text>
        </View>
        {ROWS.map((row) => (
          <Card key={row.id} className="flex-row items-center gap-3">
            <IconTile
              icon={row.icon}
              color={granted?.[row.id] ? "#15803D" : "#111318"}
              soft={granted?.[row.id] ? "bg-good-soft" : "bg-sand"}
            />
            <View className="flex-1">
              <Text className="font-strong text-base text-ink">{row.title}</Text>
              <Text className="font-body text-sm text-ink-soft">{row.text}</Text>
            </View>
            {granted?.[row.id] ? (
              <Pill label="On" soft="bg-good-soft" text="text-good" />
            ) : (
              <SmallButton title="Turn on" onPress={() => void requestPermission[row.id]()} />
            )}
          </Card>
        ))}
        <Text className="font-body text-sm text-ink-soft">
          Is a switch greyed out? Open Android Settings, then Apps, then Stop Procrastinating. Tap the three
          dots and choose “Allow restricted settings”.
        </Text>
        <View className="flex-1 justify-end pt-4">
          <Button title={onboarded ? "Done" : "Start blocking"} disabled={!ready} onPress={finish} />
        </View>
      </ScrollView>
    </SafeArea>
  );
}
