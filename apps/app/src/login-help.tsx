import { useQuery } from "@tanstack/react-query";
import { SecurityLevel, getEnrolledLevelAsync } from "expo-local-authentication";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import type { ColorName } from "@/colors";
import { TYPE } from "@/design";
import { Sheet } from "@/sheet";
import { Button, Icon } from "@/ui";
import type { IconName } from "@/ui";

type Fact = {
  title: "passkeys.noPasswords" | "passkeys.private" | "passkeys.newPhone";
  note: "passkeys.noPasswordsNote" | "passkeys.privateNote" | "passkeys.newPhoneNote";
  icon: IconName;
  color: ColorName;
  soft: string;
};
const FACTS: Array<Fact> = [
  {
    title: "passkeys.noPasswords",
    note: "passkeys.noPasswordsNote",
    icon: "fingerprint-pattern",
    color: "mind",
    soft: "bg-mind-soft",
  },
  {
    title: "passkeys.private",
    note: "passkeys.privateNote",
    icon: "shield-check",
    color: "health",
    soft: "bg-health-soft",
  },
  {
    title: "passkeys.newPhone",
    note: "passkeys.newPhoneNote",
    icon: "smartphone",
    color: "strength",
    soft: "bg-strength-soft",
  },
];

/** What the fingerprint is for, in the words of someone who has never heard of a passkey. */
export function LoginHelp({ onOtherPhone, onClose }: { onOtherPhone: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const { data: level } = useQuery({ queryKey: ["screen-lock"], queryFn: getEnrolledLevelAsync });
  return (
    <Sheet onClose={onClose}>
      <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
        {t("passkeys.helpTitle")}
      </Text>
      {level === SecurityLevel.NONE ? (
        <Text className={`rounded-2xl bg-strength-soft p-4 text-ink ${TYPE.body}`}>
          {t("passkeys.noScreenLock")}
        </Text>
      ) : null}
      <View className="gap-4 py-1">
        {FACTS.map(({ title, note, icon, color, soft }) => (
          <View key={title} accessible className="flex-row items-center gap-4">
            <View className={`h-12 w-12 items-center justify-center rounded-full ${soft}`}>
              <Icon name={icon} color={color} />
            </View>
            <View className="flex-1">
              <Text className={`text-ink ${TYPE.title}`}>{t(title)}</Text>
              <Text className={`text-ink-soft ${TYPE.body}`}>{t(note)}</Text>
            </View>
          </View>
        ))}
      </View>
      <View className="gap-2">
        <Button title={t("passkeys.gotIt")} onPress={onClose} />
        <Button title={t("passkeys.otherDevice")} kind="quiet" onPress={onOtherPhone} />
      </View>
    </Sheet>
  );
}
