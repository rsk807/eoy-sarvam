import { useRouter } from "expo-router";
import { BackHandler, Text, View } from "react-native";

import { CARD, LogoTile, TYPE } from "@/design";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { BLOCKED_LAST_SESSION } from "@/mock/stats";
import { Rise, RollingNumber } from "@/motion";
import { FOCUS_TARGET } from "@/rewards";
import { ScenePage } from "@/scene";
import { Button, SafeArea } from "@/ui";

function SummaryRow({
  order,
  label,
  value,
  color = "text-ink",
  prefix,
  suffix,
}: {
  order: number;
  label: string;
  value: number;
  /** The text class. */
  color?: string;
  prefix?: string;
  suffix?: string;
}) {
  return (
    <Rise order={order}>
      <View
        className={`min-h-[60px] flex-row items-center justify-between gap-3 ${order > 0 ? "border-t border-line" : ""}`}
      >
        <Text className={`flex-1 text-ink ${TYPE.body}`}>{label}</Text>
        <RollingNumber
          value={value}
          rollIn
          size={20}
          className={`font-code ${color}`}
          prefix={prefix}
          suffix={suffix}
        />
      </View>
    </Rise>
  );
}

function Recap({ recap, agent }: { recap: Me["recap"]; agent: Me["agent"] }) {
  const router = useRouter();
  return (
    <ScenePage
      climbed={agent.secondsToday / 60 / FOCUS_TARGET}
      header={
        <View className="flex-row">
          <LogoTile size={48} radius={14} />
        </View>
      }
      footer={
        <>
          <Button title="Open dashboard" onPress={() => router.replace("/")} />
          <Button title="Back to laptop" kind="secondary" onPress={() => BackHandler.exitApp()} />
        </>
      }
    >
      <View className="gap-6">
        <View className="gap-3">
          <Text accessibilityRole="header" className="font-headline text-[36px] leading-[42px] text-ink">
            {recap ? "Claude finished.\nNice timing." : "No finished run yet"}
          </Text>
          <Text className={`text-scene-soft ${TYPE.body}`}>
            {!recap
              ? "When your agent finishes on a paired laptop, its summary shows up here."
              : agent.working
                ? `That run was on ${recap.laptop}. It is working again, so minutes cost double.`
                : `That run was on ${recap.laptop}. Minutes are back to the normal price. Your apps stay blocked.`}
          </Text>
        </View>
        {recap ? (
          <View className={`px-5 py-1 ${CARD}`}>
            <SummaryRow
              order={0}
              label="Focused"
              value={Math.max(1, Math.round(recap.seconds / 60))}
              suffix=" min"
            />
            <SummaryRow
              order={3}
              label="Distractions blocked"
              value={BLOCKED_LAST_SESSION}
              color="text-strength"
            />
            <SummaryRow order={6} label="Coins earned" value={recap.earned} color="text-good" prefix="+" />
          </View>
        ) : null}
      </View>
    </ScenePage>
  );
}

export default function AgentFinishedScreen() {
  return (
    <SafeArea edges={[]} className="flex-1 bg-canvas">
      <MeGate>{(me) => <Recap recap={me.recap} agent={me.agent} />}</MeGate>
    </SafeArea>
  );
}
