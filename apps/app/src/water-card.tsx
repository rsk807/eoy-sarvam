import { randomUUID } from "expo-crypto";
import { Text, View } from "react-native";

import { messageOf, useLogWater } from "@/me";
import type { Me } from "@/me";
import { COINS, Card, ErrorText, IconTile, SmallButton } from "@/ui";

export function WaterCard({ water }: { water: Me["water"] }) {
  const log = useLogWater();
  const left = Math.max(0, water.cap - water.glasses);
  return (
    <Card className="gap-2">
      <View className="flex-row items-center gap-3">
        <IconTile icon={COINS.health.icon} color={COINS.health.color} soft={COINS.health.soft} />
        <View className="flex-1">
          <Text className="font-strong text-base text-ink">Drink water</Text>
          <Text className="font-body text-sm text-ink-soft">
            {water.glasses} today · {left > 0 ? `${left} more earn Health` : "all Health earned"}
          </Text>
        </View>
        <SmallButton title="+1 glass" disabled={log.isPending} onPress={() => log.mutate(randomUUID())} />
      </View>
      {log.isError ? <ErrorText>{messageOf(log.error)}</ErrorText> : null}
    </Card>
  );
}
