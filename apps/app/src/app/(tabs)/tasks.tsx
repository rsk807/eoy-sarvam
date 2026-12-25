import { useRouter } from "expo-router";
import { ScrollView, Text, View } from "react-native";

import type { Currency } from "@/me";
import { MeGate } from "@/me-gate";
import { COINS, Card, Heading, IconTile, Pill, SafeArea, SmallButton } from "@/ui";
import type { IconName } from "@/ui";
import { WaterCard } from "@/water-card";

const NEXT: Array<{ title: string; currency: Currency; coins: number; icon: IconName }> = [
  { title: "Work out", currency: "strength", coins: 4, icon: "fitness-center" },
  { title: "Call family", currency: "charisma", coins: 1, icon: "call" },
];

export default function TasksScreen() {
  const router = useRouter();
  return (
    <SafeArea edges={["top"]} className="flex-1 bg-canvas">
      <MeGate>
        {(me) => (
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <Heading>Earn minutes</Heading>
            <WaterCard water={me.water} />
            <Card className="flex-row items-center gap-3">
              <IconTile icon={COINS.mind.icon} color={COINS.mind.color} soft={COINS.mind.soft} />
              <View className="flex-1">
                <Text className="font-strong text-base text-ink">Read a chapter</Text>
                <Text className="font-strong text-sm text-mind">+2 Mind, and +2 for its quiz</Text>
              </View>
              <SmallButton title="Start" onPress={() => router.push("/read")} />
            </Card>
            {NEXT.map((task) => {
              const coin = COINS[task.currency];
              return (
                <Card key={task.title} className="flex-row items-center gap-3">
                  <IconTile icon={task.icon} color={coin.color} soft={coin.soft} />
                  <View className="flex-1">
                    <Text className="font-strong text-base text-ink">{task.title}</Text>
                    <Text className={`font-strong text-sm ${coin.text}`}>
                      +{task.coins} {coin.label}
                    </Text>
                  </View>
                  <Pill label="Coming soon" soft="bg-sand" text="text-ink-soft" />
                </Card>
              );
            })}
          </ScrollView>
        )}
      </MeGate>
    </SafeArea>
  );
}
