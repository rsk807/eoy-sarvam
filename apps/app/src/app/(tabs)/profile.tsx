import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Alert, Pressable, Switch, Text, View } from "react-native";

import { AppTile } from "@/app-logos";
import { stopBlocker } from "@/blocker";
import { TYPE } from "@/design";
import { messageOf, useUnpair } from "@/me";
import { MeGate } from "@/me-gate";
import { signOut } from "@/passkeys";
import { useReadingProgress } from "@/reading";
import { Segmented } from "@/segmented";
import { APPS, useSettings } from "@/settings";
import type { Appearance } from "@/settings";
import { TabPage } from "@/tab-bar";
import { Button, Card, ErrorText, Heading, Icon } from "@/ui";
import type { IconName } from "@/ui";

const LOOKS: Array<{ id: Appearance; label: string; icon: IconName }> = [
  { id: "system", label: "Auto", icon: "smartphone" },
  { id: "light", label: "Light", icon: "sun" },
  { id: "dark", label: "Dark", icon: "moon" },
];

function CardTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="font-title text-[18px] leading-6 text-ink">
      {children}
    </Text>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const client = useQueryClient();
  const unpair = useUnpair();
  const { appearance, setAppearance, unguarded, setGuarded, reset } = useSettings();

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
    <TabPage>
      <MeGate>
        {(me) => (
          <>
            <Heading>@{me.username}</Heading>

            <Card className="gap-3">
              <View>
                <CardTitle>Appearance</CardTitle>
                <Text className={`text-ink-soft ${TYPE.note}`}>Auto follows your phone</Text>
              </View>
              <Segmented label="Appearance" options={LOOKS} value={appearance} onChange={setAppearance} />
            </Card>

            <Card className="gap-4">
              <CardTitle>Blocked apps</CardTitle>
              {APPS.map((app) => (
                <View key={app.id} className="flex-row items-center gap-3">
                  <AppTile id={app.id} size={28} />
                  <Text className="flex-1 font-strong text-base text-ink">{app.name}</Text>
                  <Switch
                    accessibilityLabel={`Block ${app.name}`}
                    value={!unguarded.includes(app.id)}
                    onValueChange={(guarded) => setGuarded(app.id, guarded)}
                    trackColorOnClassName="accent-ink"
                    trackColorOffClassName="accent-line-deep"
                    thumbColorClassName="accent-card"
                  />
                </View>
              ))}
            </Card>

            <Card className="gap-4">
              <CardTitle>Laptops</CardTitle>
              {me.laptops.map((laptop) => (
                <View key={laptop.id} className="flex-row items-center gap-3">
                  <Icon name="laptop" />
                  <Text className="flex-1 font-strong text-base text-ink">{laptop.name}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${laptop.name}`}
                    hitSlop={12}
                    onPress={() => unpair.mutate(laptop.id)}
                  >
                    <Text className="font-strong text-sm text-bad">Remove</Text>
                  </Pressable>
                </View>
              ))}
              {unpair.isError ? <ErrorText>{messageOf(unpair.error)}</ErrorText> : null}
              <Button title="Pair a laptop" kind="secondary" onPress={() => router.push("/setup/pair")} />
            </Card>

            <Button title="Sign out" kind="quiet" onPress={confirmSignOut} />
          </>
        )}
      </MeGate>
    </TabPage>
  );
}
