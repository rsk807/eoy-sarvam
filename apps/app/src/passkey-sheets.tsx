import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useQuery } from "@tanstack/react-query";
import { SecurityLevel, getEnrolledLevelAsync } from "expo-local-authentication";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { TYPE } from "@/setup";
import { Sheet } from "@/sheet";
import { Button, ErrorText, Icon } from "@/ui";

/** A person beside an upright key. The icon sets in the app only have it lying down. */
function PasskeyIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="#2F54EB">
      <Circle cx="10" cy="8" r="4" />
      <Path d="M2 20V17.2C2 15 6.5 13.5 10 13.5C11.6 13.5 13.4 13.8 14.9 14.4C15.1 15.5 15.7 16.4 16.5 17V20H2Z" />
      <Path
        fillRule="evenodd"
        d="M19 9.5A3.5 3.5 0 0 0 17.7 16.2V20.5L19 22L21 20L19.8 18.8L21 17.6L20.3 16.2A3.5 3.5 0 0 0 19 9.5ZM19 11.4A1.1 1.1 0 1 1 19 13.6A1.1 1.1 0 0 1 19 11.4Z"
      />
    </Svg>
  );
}

function ScanRing() {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.set(withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true));
    return () => {
      cancelAnimation(pulse);
    };
  }, [pulse]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.4 - pulse.get() * 0.25,
    transform: [{ scale: 1 + pulse.get() * 0.1 }],
  }));

  return (
    <View className="my-2 h-[108px] w-[108px] items-center justify-center self-center">
      <Animated.View style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }, style]}>
        <View className="flex-1 rounded-full border-2 border-mind bg-mind/15" />
      </Animated.View>
      <View className="h-[84px] w-[84px] items-center justify-center rounded-full border-2 border-ink bg-canvas">
        <Icon name="fingerprint" size={42} />
      </View>
    </View>
  );
}

export function PasskeySheet({
  username,
  busy,
  error,
  onVerify,
  onOtherWay,
  onClose,
}: {
  username: string;
  busy: boolean;
  error: string | undefined;
  onVerify: () => void;
  onOtherWay: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet scrim="bg-night/65" onClose={onClose}>
      <View className="flex-row items-center justify-between">
        <Text className={`text-ink-soft ${TYPE.label}`}>Google Password Manager</Text>
        <View className="flex-row items-center gap-1 rounded-full bg-sand px-3 py-1">
          <Icon name="alternate-email" size={14} />
          <Text className={`text-ink ${TYPE.label}`}>{username}</Text>
        </View>
      </View>
      <ScanRing />
      <View className="max-w-[300px] gap-1 self-center">
        <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headline}`}>
          Confirm with{"\n"}your fingerprint
        </Text>
        <Text className={`text-center text-ink-soft ${TYPE.note}`}>
          Touch the sensor to sign in to Stop Procrastinating with your device passkey.
        </Text>
      </View>
      <View className="gap-2 pt-2">
        {error === undefined ? null : <ErrorText>{error}</ErrorText>}
        <Button title="Verify Fingerprint" icon="fingerprint" busy={busy} onPress={onVerify} />
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onOtherWay}
          className="min-h-[48px] items-center justify-center rounded-full active:opacity-70"
        >
          <Text className={`text-ink-soft ${TYPE.labelLarge}`}>Try another way</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

function HelpIcon({ soft, children }: { soft: string; children: ReactNode }) {
  return <View className={`h-9 w-9 items-center justify-center rounded-full ${soft}`}>{children}</View>;
}

export function PasskeyHelpSheet({
  busy,
  error,
  onGuest,
  onClose,
}: {
  busy: boolean;
  error: string | undefined;
  onGuest: () => void;
  onClose: () => void;
}) {
  const { data: level } = useQuery({ queryKey: ["screen-lock"], queryFn: getEnrolledLevelAsync });
  return (
    <Sheet scrim="bg-ink/45" onClose={onClose}>
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1 flex-row items-center gap-2">
          <View className="h-9 w-9 items-center justify-center rounded-2xl bg-mind-soft">
            <PasskeyIcon />
          </View>
          <Text accessibilityRole="header" className={`shrink text-ink ${TYPE.headline}`}>
            Passwordless Passkeys
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close help"
          hitSlop={6}
          onPress={onClose}
          className="h-9 w-9 items-center justify-center rounded-full bg-sand active:opacity-70"
        >
          <Icon name="close" size={18} />
        </Pressable>
      </View>

      <View className="gap-2">
        <View className="flex-row items-start gap-3 rounded-2xl border border-line bg-canvas p-3">
          <HelpIcon soft="bg-mind-soft">
            <Icon name="fingerprint" color="#2F54EB" />
          </HelpIcon>
          <View className="flex-1 gap-1">
            <Text className={`text-ink ${TYPE.title}`}>No passwords to forget</Text>
            <Text className={`text-ink-soft ${TYPE.note}`}>
              Your passkey stays encrypted on your device and verifies with a single fingerprint tap.
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-3 rounded-2xl border border-line bg-canvas p-3">
          <HelpIcon soft="bg-health-soft">
            <Icon name="verified-user" color="#15803D" />
          </HelpIcon>
          <View className="flex-1">
            <Text className={`text-ink ${TYPE.title}`}>Android 9+ & Play Services</Text>
            <Text className={`text-ink-soft ${TYPE.note}`}>
              {level === SecurityLevel.NONE
                ? "This phone has no screen lock yet"
                : "Credential Manager supported"}
            </Text>
          </View>
          {level !== undefined && level !== SecurityLevel.NONE ? (
            <View className="flex-row items-center gap-1 rounded-full bg-health-soft px-2 py-1">
              <Icon name="check-circle" size={14} color="#15803D" />
              <Text className={`text-good ${TYPE.label}`}>Ready</Text>
            </View>
          ) : null}
        </View>

        <View className="gap-2 rounded-2xl border border-line bg-canvas p-3">
          <View className="flex-row items-center gap-2">
            <MaterialCommunityIcons name="shield-account-outline" size={18} color="#5A6070" />
            <Text className={`text-ink ${TYPE.title}`}>Need a backup sign-in?</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy, disabled: busy }}
            disabled={busy}
            onPress={onGuest}
            className={`min-h-[48px] items-center justify-center rounded-full border border-line bg-card px-4 active:opacity-70 ${busy ? "opacity-50" : ""}`}
          >
            <Text className={`text-ink ${TYPE.labelLarge}`}>Continue with Guest Demo</Text>
          </Pressable>
          {error === undefined ? null : <ErrorText>{error}</ErrorText>}
        </View>
      </View>

      <Button title="Back to Sign In" onPress={onClose} />
    </Sheet>
  );
}
