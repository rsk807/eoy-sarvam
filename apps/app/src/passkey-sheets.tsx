import { useQuery } from "@tanstack/react-query";
import { SecurityLevel, getEnrolledLevelAsync } from "expo-local-authentication";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { TYPE } from "@/design";
import { APP_NAME } from "@/settings";
import { Sheet } from "@/sheet";
import { Button, ErrorText, Icon } from "@/ui";

/** The name of a Google product, so it is the same in every language. */
const PASSWORD_MANAGER = "Google Password Manager";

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
        <Icon name="fingerprint-pattern" size={42} />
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
  /** Unknown when signing in, because the passkey says who it is. */
  username: string | undefined;
  busy: boolean;
  error: string | undefined;
  onVerify: () => void;
  onOtherWay: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet onClose={onClose}>
      <View className="flex-row items-center justify-between">
        <Text className={`text-ink-soft ${TYPE.label}`}>{PASSWORD_MANAGER}</Text>
        {username === undefined ? null : (
          <View className="flex-row items-center gap-1 rounded-full bg-sand px-3 py-1">
            <Icon name="at-sign" size={14} />
            <Text className={`text-ink ${TYPE.label}`}>{username}</Text>
          </View>
        )}
      </View>
      <ScanRing />
      <View className="max-w-[300px] gap-1 self-center">
        <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headline}`}>
          {t("passkeys.confirm")}
        </Text>
        <Text className={`text-center text-ink-soft ${TYPE.note}`}>
          {t("passkeys.touch", { app: APP_NAME })}
        </Text>
      </View>
      <View className="gap-2 pt-2">
        {error === undefined ? null : <ErrorText>{error}</ErrorText>}
        <Button title={t("passkeys.verify")} icon="fingerprint-pattern" busy={busy} onPress={onVerify} />
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onOtherWay}
          className="min-h-[48px] items-center justify-center rounded-full active:opacity-70"
        >
          <Text className={`text-ink-soft ${TYPE.labelLarge}`}>{t("passkeys.otherWay")}</Text>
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
  onOtherDevice,
  onClose,
}: {
  busy: boolean;
  error: string | undefined;
  onOtherDevice: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { data: level } = useQuery({ queryKey: ["screen-lock"], queryFn: getEnrolledLevelAsync });
  return (
    <Sheet onClose={onClose}>
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1 flex-row items-center gap-2">
          <View className="h-9 w-9 items-center justify-center rounded-2xl bg-mind-soft">
            <Icon name="user-round-key" color="mind" />
          </View>
          <Text accessibilityRole="header" className={`shrink text-ink ${TYPE.headline}`}>
            {t("passkeys.helpTitle")}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("passkeys.closeHelp")}
          hitSlop={6}
          onPress={onClose}
          className="h-9 w-9 items-center justify-center rounded-full bg-sand active:opacity-70"
        >
          <Icon name="x" size={18} />
        </Pressable>
      </View>

      <View className="gap-2">
        <View className="flex-row items-start gap-3 rounded-2xl border border-line bg-canvas p-3">
          <HelpIcon soft="bg-mind-soft">
            <Icon name="fingerprint-pattern" color="mind" />
          </HelpIcon>
          <View className="flex-1 gap-1">
            <Text className={`text-ink ${TYPE.title}`}>{t("passkeys.noPasswords")}</Text>
            <Text className={`text-ink-soft ${TYPE.note}`}>{t("passkeys.noPasswordsNote")}</Text>
          </View>
        </View>

        <View className="flex-row items-center gap-3 rounded-2xl border border-line bg-canvas p-3">
          <HelpIcon soft="bg-health-soft">
            <Icon name="shield-check" color="good" />
          </HelpIcon>
          <View className="flex-1">
            <Text className={`text-ink ${TYPE.title}`}>{t("passkeys.requirements")}</Text>
            <Text className={`text-ink-soft ${TYPE.note}`}>
              {t(level === SecurityLevel.NONE ? "passkeys.noScreenLock" : "passkeys.supported")}
            </Text>
          </View>
          {level !== undefined && level !== SecurityLevel.NONE ? (
            <View className="flex-row items-center gap-1 rounded-full bg-health-soft px-2 py-1">
              <Icon name="circle-check" size={14} color="good" />
              <Text className={`text-good ${TYPE.label}`}>{t("passkeys.ready")}</Text>
            </View>
          ) : null}
        </View>

        <View className="gap-2 rounded-2xl border border-line bg-canvas p-3">
          <View className="flex-row items-center gap-2">
            <Icon name="shield-user" size={18} color="ink-soft" />
            <Text className={`text-ink ${TYPE.title}`}>{t("passkeys.backup")}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy, disabled: busy }}
            disabled={busy}
            onPress={onOtherDevice}
            className={`min-h-[48px] items-center justify-center rounded-full border border-line bg-card px-4 active:opacity-70 ${busy ? "opacity-50" : ""}`}
          >
            <Text className={`text-ink ${TYPE.labelLarge}`}>{t("passkeys.otherDevice")}</Text>
          </Pressable>
          {error === undefined ? null : <ErrorText>{error}</ErrorText>}
        </View>
      </View>

      <Button title={t("passkeys.backToSignIn")} onPress={onClose} />
    </Sheet>
  );
}
