import { useLocalSearchParams, useRouter } from "expo-router";
import type { Href } from "expo-router";
import { Text, View } from "react-native";

import { CARD, TYPE } from "@/design";
import { ResultPage } from "@/result-page";
import { Button, Icon } from "@/ui";

/** Only screens of this app, because a link from outside can open this screen too. */
const routeOf = (to: string | undefined): Href => (to && /^\/(?!\/)/.test(to) ? to : "/tasks");

export default function RetryScreen() {
  const router = useRouter();
  const { title, reason, to } = useLocalSearchParams<{ title?: string; reason?: string; to?: string }>();
  const again = to?.startsWith("/call")
    ? "You can call back to finish a quick catch-up"
    : "You can fix this and try once more";
  return (
    <ResultPage
      status={
        <View className="rounded-full bg-strength-soft px-3 py-1">
          <Text className={`text-strength ${TYPE.label}`}>Verification Needed</Text>
        </View>
      }
      footer={
        <>
          <Button title="Try Again" icon="rotate-ccw" onPress={() => router.replace(routeOf(to))} />
          <Button title="Pick Another Task" kind="secondary" onPress={() => router.replace("/tasks")} />
        </>
      }
    >
      <View className="w-full items-center gap-4">
        <View className="h-[104px] w-[104px] items-center justify-center rounded-[24px] border border-[#D97706] bg-strength-soft">
          <Icon name="rotate-cw" size={40} color="#B45309" />
        </View>
        <View className="max-w-[310px] gap-1">
          <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
            {title ?? "Almost there"}
          </Text>
          <Text className={`text-center text-ink-soft ${TYPE.body}`}>
            {reason ?? "We could not confirm this one, so it earned nothing yet."}
          </Text>
        </View>
        <View className={`w-full flex-row items-start gap-3 p-4 ${CARD}`}>
          <View className="h-9 w-9 items-center justify-center rounded-2xl bg-mind-soft">
            <Icon name="lightbulb" color="#2F54EB" />
          </View>
          <View className="flex-1 gap-1">
            <Text className={`text-ink ${TYPE.title}`}>Quick tip</Text>
            <Text className={`text-ink-soft ${TYPE.note}`}>
              {again}, or pick another task like reading or logging water.
            </Text>
          </View>
        </View>
      </View>
    </ResultPage>
  );
}
