import { ScrollView, Text, View } from "react-native";

import type { Currency } from "@/me";
import { MeGate } from "@/me-gate";
import { COINS, Card, Heading, IconTile, Pill, SafeArea } from "@/ui";
import type { IconName } from "@/ui";
import { WaterCard } from "@/water-card";

const NEXT: Array<{ title: string; currency: Currency; coins: number; icon: IconName }> = [
  { title: "Read a chapter", currency: "mind", coins: 2, icon: "menu-book" },
  { title: "Take a skill quiz", currency: "mind", coins: 2, icon: "psychology" },
  { title: "Work out", currency: "strength", coins: 4, icon: "fitness-center" },
  { title: "Call family", currency: "charisma", coins: 1, icon: "call" },
];

export default function TasksScreen() {
  return (
    <SafeArea edges={["top"]} className="flex-1 bg-canvas">
      <MeGate>
        {(me) => (
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <Heading>Earn minutes</Heading>
            <WaterCard water={me.water} />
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
