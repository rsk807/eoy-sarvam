import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";

import { stopBlocker } from "@/blocker";
import { messageOf, useUnpair } from "@/me";
import { MeGate } from "@/me-gate";
import { useSession } from "@/session";
import { APPS, useSettings } from "@/settings";
import { Button, Card, ErrorText, Heading, Icon, SafeArea } from "@/ui";

export default function ProfileScreen() {
  const router = useRouter();
  const client = useQueryClient();
  const unpair = useUnpair();
  const { unguarded, setGuarded, reset } = useSettings();

  const signOut = () => {
    Alert.alert(
      "Sign out?",
      "You can sign back in on this phone. Creating a new account here replaces this one, with its coins and streak.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign out",
          style: "destructive",
          onPress: async () => {
            stopBlocker();
            reset();
            client.clear();
            await useSession.getState().signOut();
          },
        },
      ],
    );
  };

  return (
    <SafeArea edges={["top"]} className="flex-1 bg-canvas">
      <MeGate>
        {(me) => (
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <Heading>@{me.username}</Heading>

            <Card className="gap-4">
              <Text className="font-strong text-sm text-ink-soft">Blocked apps</Text>
              {APPS.map((app) => (
                <View key={app.id} className="flex-row items-center gap-3">
                  <MaterialCommunityIcons name={app.icon} size={26} color={app.color} />
                  <Text className="flex-1 font-strong text-base text-ink">{app.name}</Text>
                  <Switch
                    accessibilityLabel={`Block ${app.name}`}
                    value={!unguarded.includes(app.id)}
                    onValueChange={(guarded) => setGuarded(app.id, guarded)}
                    trackColor={{ true: "#111318", false: "#D6D2C7" }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              ))}
            </Card>

            <Card className="gap-4">
              <Text className="font-strong text-sm text-ink-soft">Laptops</Text>
              {me.laptops.map((laptop) => (
                <View key={laptop.id} className="flex-row items-center gap-3">
                  <Icon name="laptop-mac" />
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

            <Button title="Sign out" kind="quiet" onPress={signOut} />
          </ScrollView>
        )}
      </MeGate>
    </SafeArea>
  );
}
