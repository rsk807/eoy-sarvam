import type { ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import Svg, { Rect } from "react-native-svg";

import { useMe } from "@/me";
import { APPS, useSettings } from "@/settings";
import { LogoTile, RAISED, TYPE } from "@/setup";
import { Button, Icon, SafeArea } from "@/ui";
import { waterGoal } from "@/water-goal";

/** Filled like the other two icons in the list, which MaterialIcons does not offer. */
function LaptopIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Rect x="3" y="4" width="18" height="13" rx="2" fill={color} />
      <Rect x="1" y="18" width="22" height="2" rx="1" fill={color} />
    </Svg>
  );
}

function SummaryRow({
  icon,
  soft,
  text,
  last = false,
}: {
  icon: ReactNode;
  soft: string;
  text: string;
  last?: boolean;
}) {
  return (
    <View className={`flex-row items-center gap-3 px-4 py-3 ${last ? "" : "border-b border-line"}`}>
      <View className={`h-9 w-9 items-center justify-center rounded-2xl ${soft}`}>{icon}</View>
      <Text className={`flex-1 text-ink ${TYPE.labelLarge}`}>{text}</Text>
    </View>
  );
}

export default function ReadyScreen() {
  const { data: me } = useMe();
  const { gym, unguarded, finishOnboarding } = useSettings();
  const guarded = APPS.filter(({ id }) => !unguarded.includes(id)).map(({ name }) => name);
  const paired = (me?.laptops.length ?? 0) > 0;
  return (
    <SafeArea className="flex-1 bg-canvas">
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "space-between",
          paddingHorizontal: 20,
          paddingVertical: 32,
        }}
      >
        <View className="items-center pt-2">
          <View className="rounded-full bg-good-soft px-3 py-1">
            <Text className={`text-good ${TYPE.label}`}>Setup Complete</Text>
          </View>
        </View>

        <View className="items-center gap-5 py-6">
          <View className="h-[124px] w-[124px] items-center justify-center">
            <View className="absolute left-3 top-2 h-2 w-2 rounded-full bg-mind" />
            <View className="absolute right-2 top-3 h-2 w-2 rounded-full bg-health" />
            <View className="absolute bottom-3 left-2 h-2 w-2 rounded-full bg-charisma" />
            <View className="absolute bottom-2 right-3 h-2 w-2 rounded-full bg-[#D97706]" />
            <LogoTile size={96} radius={24} />
          </View>
          <View className="max-w-[300px] gap-1">
            <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
              You are ready to focus
            </Text>
            <Text className={`text-center text-ink-soft ${TYPE.body}`}>
              {paired ? "Your phone shield and laptop agent are synced." : "Your phone shield is ready."} Turn
              distractions into real-world habits.
            </Text>
          </View>
          <View className={`w-full overflow-hidden ${RAISED}`}>
            <SummaryRow
              icon={<Icon name="shield" color="#F8FAFC" />}
              soft="bg-night"
              text={`${guarded.length} ${guarded.length === 1 ? "app" : "apps"} guarded: ${guarded.join(", ")}`}
            />
            <SummaryRow
              icon={<Icon name="water-drop" color="#0D9488" />}
              soft="bg-health-soft"
              text={gym ? `${waterGoal(gym.weight).liters}L daily water goal` : "Drink water to earn Health"}
            />
            <SummaryRow
              icon={<LaptopIcon color={paired ? "#15803D" : "#5A6070"} />}
              soft={paired ? "bg-good-soft" : "bg-sand"}
              text={paired ? "Laptop connected" : "No laptop yet. Pair one in Profile"}
              last
            />
          </View>
        </View>

        <View className="pb-2 pt-4">
          <Button title="Go to Dashboard" trailingIcon="arrow-forward" onPress={finishOnboarding} />
        </View>
      </ScrollView>
    </SafeArea>
  );
}
