import { useRouter } from "expo-router";
import { Text, View } from "react-native";

import type { ColorName } from "@/colors";
import { CARD, LogoTile, TYPE } from "@/design";
import { Rise } from "@/motion";
import { ScenePage } from "@/scene";
import { Button, Icon } from "@/ui";
import type { IconName } from "@/ui";

const STEPS: Array<{ text: string; icon: IconName; color: ColorName; soft: string }> = [
  { text: "Claude starts working", icon: "laptop", color: "mind", soft: "bg-mind-soft" },
  {
    text: "Instagram, YouTube and Snapchat lock",
    icon: "lock",
    color: "strength",
    soft: "bg-strength-soft",
  },
  { text: "Read, move or drink water to unlock", icon: "droplet", color: "health", soft: "bg-health-soft" },
];

export default function WelcomeScreen() {
  const router = useRouter();
  return (
    <ScenePage
      climbed={0.55}
      header={
        <View className="flex-row items-center gap-3">
          <LogoTile size={36} radius={10} />
          <Text className="font-strong text-[15px] leading-[22px] text-ink">Stop Procrastinating</Text>
        </View>
      }
      footer={
        <>
          {STEPS.map(({ text, icon, color, soft }, index) => (
            <Rise key={text} order={2 + index * 5}>
              <View className={`flex-row items-center gap-3 p-3 ${CARD}`}>
                <View className={`h-11 w-11 items-center justify-center rounded-2xl ${soft}`}>
                  <Icon name={icon} color={color} />
                </View>
                <Text className="flex-1 font-strong text-[15px] leading-[22px] text-ink">{text}</Text>
              </View>
            </Rise>
          ))}
          <View className="pt-2">
            <Button title="Get started" onPress={() => router.navigate("/handle")} />
          </View>
        </>
      }
    >
      <View className="flex-1 gap-4 pb-10">
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.2}
          className="font-headline text-[40px] leading-[46px] tracking-[-1.2px] text-ink"
        >
          Your AI builds.{"\n"}You stay grounded.
        </Text>
        <Text className={`max-w-[320px] text-ink ${TYPE.body}`}>
          Social apps stay locked until you do something real.
        </Text>
      </View>
    </ScenePage>
  );
}
