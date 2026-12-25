import { useRouter } from "expo-router";
import { BackHandler, Text, View } from "react-native";

import { CARD, LogoTile, TYPE } from "@/design";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { BLOCKED_LAST_SESSION } from "@/mock/stats";
import { ResultPage } from "@/result-page";
import { Button, Icon, SafeArea } from "@/ui";

/** 18m 24s, or 1h 5m from an hour on. */
const durationText = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  return minutes < 60
    ? `${minutes}m ${Math.floor(seconds % 60)}s`
    : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

function SummaryRow({
  label,
  value,
  color = "text-ink",
  last = false,
}: {
  label: string;
  value: string;
  color?: string;
  last?: boolean;
}) {
  return (
    <View
      accessible
      className={`flex-row items-center justify-between px-4 py-3 ${last ? "" : "border-b border-line"}`}
    >
      <Text className={`text-ink-soft ${TYPE.body}`}>{label}</Text>
      <Text className={`font-code text-[16px] leading-[22px] ${color}`}>{value}</Text>
    </View>
  );
}

function Recap({ recap, working }: { recap: Me["recap"]; working: boolean }) {
  const router = useRouter();
  const price = working
    ? "It is working again, so minutes cost double."
    : "Guarded apps stay blocked, and minutes are back to the normal price.";
  return (
    <ResultPage
      status={
        <View className="flex-row items-center gap-1 rounded-full border border-health/30 bg-health-soft px-3 py-1">
          <Icon name={recap ? "circle-check" : "laptop"} size={16} color="#15803D" />
          <Text className={`text-good ${TYPE.label}`}>
            {!recap ? "No run yet" : working ? "Working again" : "Normal price again"}
          </Text>
        </View>
      }
      footer={
        <>
          <Button title="Return to Laptop" onPress={() => BackHandler.exitApp()} />
          <Button title="Open Dashboard" kind="secondary" onPress={() => router.replace("/")} />
        </>
      }
    >
      <View className="w-full items-center gap-4">
        <View className="h-[84px] w-[84px] items-center justify-center rounded-[20px] border border-line bg-card">
          <LogoTile size={64} radius={16} />
        </View>
        <View className="gap-1">
          <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
            {recap ? "Your agent finished building" : "No finished run yet"}
          </Text>
          <Text className={`text-center text-ink-soft ${TYPE.body}`}>
            {recap
              ? `Claude Code completed its run on ${recap.laptop}. ${price}`
              : "When your agent finishes on a paired laptop, its summary shows up here."}
          </Text>
        </View>
        {recap ? (
          <View className={`w-full overflow-hidden ${CARD}`}>
            <SummaryRow label="Focus Duration" value={durationText(recap.seconds)} />
            <SummaryRow
              label="Distractions Blocked"
              value={String(BLOCKED_LAST_SESSION)}
              color="text-strength"
            />
            <SummaryRow label="Break Currency Earned" value={`+${recap.earned}`} color="text-good" last />
          </View>
        ) : null}
      </View>
    </ResultPage>
  );
}

export default function AgentFinishedScreen() {
  return (
    <SafeArea edges={[]} className="flex-1 bg-canvas">
      <MeGate>{(me) => <Recap recap={me.recap} working={me.agent.working} />}</MeGate>
    </SafeArea>
  );
}
