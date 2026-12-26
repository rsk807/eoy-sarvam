import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Text, View } from "react-native";
import Animated, { useAnimatedProps } from "react-native-reanimated";
import Svg, { ClipPath, Defs, Path, Rect } from "react-native-svg";

import { readPermissions, requestPermission } from "@/blocker";
import type { Permissions } from "@/blocker";
import { useColor } from "@/colors";
import { CARD, TYPE } from "@/design";
import { messageOf } from "@/me";
import { useGrow } from "@/motion";
import { useSession } from "@/session";
import { SetupPage, StepHeader } from "@/setup";
import { Button, ErrorText, Icon, SmallButton } from "@/ui";
import type { IconName } from "@/ui";

type Permission = {
  id: keyof Permissions;
  title: string;
  text: string;
  icon: IconName;
};

const ROWS: Array<Permission> = [
  {
    id: "usage",
    title: "Usage access",
    text: "Sees when a blocked app opens",
    icon: "chart-no-axes-combined",
  },
  { id: "overlay", title: "Show over other apps", text: "Puts the lock screen on top", icon: "layers" },
  {
    id: "notifications",
    title: "Notifications",
    text: "Tells you when Claude is done",
    icon: "bell-ring",
  },
  { id: "battery", title: "Battery", text: "Keeps the shield awake", icon: "battery-plus" },
];

const SHIELD =
  "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z";
const SHIELD_TOP = 2;
const SHIELD_HEIGHT = 20;
const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** Fills up from the bottom, a quarter for each permission. */
function Shield({ granted }: { granted: number }) {
  const filled = useGrow(granted / ROWS.length, { duration: 600 });
  const animatedProps = useAnimatedProps(() => ({
    y: SHIELD_TOP + SHIELD_HEIGHT * (1 - filled.get()),
  }));
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${granted} of ${ROWS.length} permissions are on`}
    >
      <Svg width={80} height={88} viewBox="3 1 18 22" fill="none">
        <Defs>
          <ClipPath id="shield">
            <Path d={SHIELD} />
          </ClipPath>
        </Defs>
        <Path d={SHIELD} fill={useColor("sand")} />
        <AnimatedRect
          x={0}
          width={24}
          height={SHIELD_HEIGHT}
          fill={useColor("good")}
          clipPath="url(#shield)"
          animatedProps={animatedProps}
        />
        <Path d={SHIELD} stroke={useColor("ink")} strokeWidth={0.75} />
      </Svg>
    </View>
  );
}

function PermissionCard({
  row,
  granted,
  onEnable,
}: {
  row: Permission;
  granted: boolean;
  onEnable: () => void;
}) {
  return (
    <View className={`min-h-[68px] flex-row items-center gap-3 px-3 py-2 ${CARD}`}>
      <View className="flex-1 flex-row items-center gap-3">
        <View
          className={`h-10 w-10 items-center justify-center rounded-2xl ${granted ? "bg-good-soft" : "bg-sand"}`}
        >
          <Icon name={row.icon} color={granted ? "good" : "ink"} />
        </View>
        <View className="flex-1">
          <Text className="font-strong text-[15px] leading-[22px] text-ink">{row.title}</Text>
          <Text className={`text-ink-soft ${TYPE.note}`}>{row.text}</Text>
        </View>
      </View>
      {granted ? (
        <View className="flex-row items-center gap-1 rounded-full bg-good-soft px-3 py-1">
          <Icon name="check" size={14} color="good" />
          <Text className={`text-good ${TYPE.label}`}>On</Text>
        </View>
      ) : (
        <SmallButton title="Turn on" label={`Turn on ${row.title}`} onPress={onEnable} />
      )}
    </View>
  );
}

export default function PermissionsScreen() {
  const router = useRouter();
  // Usage access and overlay are changed in Android's settings, which report nothing back. So keep checking.
  const { data: granted } = useQuery({
    queryKey: ["permissions"],
    queryFn: readPermissions,
    refetchInterval: 1500,
  });
  const request = useMutation({ mutationFn: async (id: keyof Permissions) => requestPermission[id]() });
  const ready = granted?.usage === true && granted.overlay;
  const asked = request.variables;
  const stuck = (asked === "usage" || asked === "overlay") && granted?.[asked] === false;

  return (
    <SetupPage>
      <StepHeader step={1} onBack={() => void useSession.getState().signOut()} />
      <View className="flex-row items-center gap-4">
        <Shield granted={ROWS.filter(({ id }) => granted?.[id]).length} />
        <View className="flex-1 gap-1">
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            Build your shield
          </Text>
          <Text className={`text-ink-soft ${TYPE.note}`}>The first two are needed to block apps</Text>
        </View>
      </View>
      <View className="gap-2">
        {ROWS.map((row) => (
          <PermissionCard
            key={row.id}
            row={row}
            granted={granted?.[row.id] === true}
            onEnable={() => request.mutate(row.id)}
          />
        ))}
        {stuck ? (
          <Text className={`text-ink-soft ${TYPE.note}`}>
            Is the switch greyed out? Open Android Settings, then Apps, then this app. Tap the three dots and
            choose “Allow restricted settings”.
          </Text>
        ) : null}
        {request.isError ? <ErrorText>{messageOf(request.error)}</ErrorText> : null}
      </View>
      <View className="py-2">
        <Button title="Continue" disabled={!ready} onPress={() => router.navigate("/setup/pair")} />
      </View>
    </SetupPage>
  );
}
