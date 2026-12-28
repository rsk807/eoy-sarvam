import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { BackHandler, Text, View } from "react-native";
import { useAnimatedStyle } from "react-native-reanimated";

import { CARD, LogoTile, TYPE } from "@/design";
import type { Me } from "@/me";
import { MeGate } from "@/me-gate";
import { MotionView, RollingNumber, useGrow } from "@/motion";
import { FOCUS_TARGET } from "@/rewards";
import { ScenePage } from "@/scene";
import { countTriesBetween, useTries } from "@/tries";
import { Button, SafeArea } from "@/ui";

/** Rise can stay invisible here, because a notification opens this screen while the app is still coming to the front. */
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
  const shown = useGrow(1, { duration: 420, delay: order * 70 });
  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateY: 12 * (1 - shown.get()) }],
  }));
  return (
    <MotionView style={style}>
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
    </MotionView>
  );
}

function Recap({ recap, agent }: { recap: Me["recap"]; agent: Me["agent"] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const tries = useTries((state) => state.tries);
  const endedAt = recap ? new Date(recap.endedAt).getTime() : 0;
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
          <Button title={t("recap.openDashboard")} onPress={() => router.replace("/")} />
          <Button title={t("recap.backToLaptop")} kind="secondary" onPress={() => BackHandler.exitApp()} />
        </>
      }
    >
      <View className="gap-6">
        <View className="gap-3">
          <Text accessibilityRole="header" className="font-headline text-[36px] leading-[48px] text-ink">
            {recap ? `${t("recap.finished")}\n${t("recap.timing")}` : t("recap.empty")}
          </Text>
          <Text className={`text-scene-soft ${TYPE.body}`}>
            {recap
              ? t(agent.working ? "recap.workingAgain" : "recap.idle", { laptop: recap.laptop })
              : t("recap.emptyText")}
          </Text>
        </View>
        {recap ? (
          <View className={`px-5 py-1 ${CARD}`}>
            <SummaryRow
              order={0}
              label={t("recap.focused")}
              value={Math.max(1, Math.round(recap.seconds / 60))}
              suffix={` ${t("units.min")}`}
            />
            <SummaryRow
              order={3}
              label={t("recap.blocked")}
              value={countTriesBetween(tries, endedAt - recap.seconds * 1000, endedAt)}
              color="text-strength"
            />
            <SummaryRow
              order={6}
              label={t("recap.coins")}
              value={recap.earned}
              color="text-good"
              prefix="+"
            />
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
