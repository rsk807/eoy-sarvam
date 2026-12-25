import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import { LogoTile, TYPE } from "@/design";
import { Button, SafeArea } from "@/ui";
import { WorkspaceArt } from "@/workspace-art";

const STEPS = [
  { text: "Laptop agent starts working", soft: "bg-mind-soft", color: "text-mind" },
  { text: "Social apps pause automatically", soft: "bg-ink", color: "text-white" },
  {
    text: "Read, train, hydrate, or call family to unlock breaks",
    soft: "bg-health-soft",
    color: "text-good",
  },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const next = () => router.navigate("/handle");
  return (
    <SafeArea className="flex-1 bg-canvas">
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "space-between",
          gap: 16,
          paddingHorizontal: 20,
          paddingTop: 20,
          paddingBottom: 24,
        }}
      >
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <LogoTile size={36} radius={16} />
            <Text className={`text-ink ${TYPE.title}`}>Stop Procrastinating</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={next}
            className="rounded-full border border-line bg-sand px-3 py-1 active:opacity-70"
          >
            <Text className={`text-ink-soft ${TYPE.label}`}>Skip</Text>
          </Pressable>
        </View>

        <View className="gap-4">
          <View className="rounded-[20px] border border-line bg-card p-2 shadow-sm">
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel="A laptop working beside a book, a mug and a desk lamp"
              className="w-full overflow-hidden rounded-2xl"
              style={{ aspectRatio: 360 / 220 }}
            >
              <WorkspaceArt />
            </View>
          </View>
          <View className="gap-1">
            <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
              Your AI builds. You stay grounded.
            </Text>
            <Text className={`text-ink-soft ${TYPE.body}`}>
              Turn every coding run into real-world momentum instead of doomscrolling.
            </Text>
          </View>
          <View className="gap-2">
            {STEPS.map(({ text, soft, color }, index) => (
              <View
                key={text}
                className="flex-row items-center gap-3 rounded-2xl border border-line bg-card p-3"
              >
                <View className={`h-7 w-7 items-center justify-center rounded-full ${soft}`}>
                  <Text className={`${color} ${TYPE.code}`}>{index + 1}</Text>
                </View>
                <Text className={`flex-1 text-ink ${TYPE.body}`}>{text}</Text>
              </View>
            ))}
          </View>
        </View>

        <View className="gap-3">
          <View className="flex-row items-center justify-center gap-1" accessibilityElementsHidden>
            <View className="h-2 w-6 rounded-full bg-ink" />
            <View className="h-2 w-2 rounded-full bg-line" />
            <View className="h-2 w-2 rounded-full bg-line" />
          </View>
          <Button title="Get Started" onPress={next} />
        </View>
      </ScrollView>
    </SafeArea>
  );
}
