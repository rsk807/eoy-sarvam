import { Text, View } from "react-native";

import { AppTile } from "@/app-logos";
import { Page, PageHeader, Toggle } from "@/design";
import { BLOCKED_TODAY } from "@/mock/stats";
import { APPS, useSettings } from "@/settings";
import { Icon } from "@/ui";

const blockedText = (times: number) => `Blocked ${times} ${times === 1 ? "time" : "times"} today`;

export default function GuardedAppsScreen() {
  const { unguarded, setGuarded } = useSettings();
  return (
    <Page
      gap={20}
      footer={
        <View className="mb-2 flex-row items-start gap-3 rounded-2xl border border-line bg-card p-4">
          <View className="pt-0.5">
            <Icon name="shield-check" color="#2F54EB" />
          </View>
          <Text className="flex-1 font-body text-[12px] leading-5 text-ink-soft">
            These apps are always blocked until you buy time. It costs double while your laptop AI agent is
            working.
          </Text>
        </View>
      }
    >
      <PageHeader title="Guarded Apps" centered />
      <View className="gap-3">
        {APPS.map(({ id, name }) => {
          const guarded = !unguarded.includes(id);
          return (
            <View
              key={id}
              className="flex-row items-center gap-3.5 rounded-2xl border border-b-2 border-line bg-card p-4"
            >
              <AppTile id={id} size={48} />
              <View className="flex-1">
                <Text className="font-label text-[16px] leading-6 text-ink">{name}</Text>
                <Text className="mt-0.5 font-code-soft text-[12px] leading-4 text-ink-soft">
                  {guarded ? blockedText(BLOCKED_TODAY[id] ?? 0) : "Not blocked"}
                </Text>
              </View>
              <Toggle label={`Guard ${name}`} value={guarded} onChange={(value) => setGuarded(id, value)} />
            </View>
          );
        })}
      </View>
    </Page>
  );
}
