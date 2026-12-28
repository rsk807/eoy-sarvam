import { ImpactFeedbackStyle, impactAsync } from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { AppIcon } from "@/app-logos";
import { ask } from "@/ask";
import { TYPE } from "@/design";
import { freeTomorrow, keepLocked, lockApp, undoLock } from "@/locked-apps";
import type { PhoneApp } from "@/locked-apps";
import { APPS, useSettings } from "@/settings";
import { SmallButton } from "@/ui";

/** The apps that were locked on this visit. They can be undone at once, because they were free a moment ago. */
export const useFreshLocks = () => {
  const [fresh, setFresh] = useState<Array<string>>([]);
  useFocusEffect(useCallback(() => () => setFresh([]), []));
  return {
    fresh,
    lock: (app: PhoneApp) => {
      void impactAsync(ImpactFeedbackStyle.Medium);
      setFresh([...fresh, app.id]);
      lockApp(app);
    },
  };
};

export function LockRow({
  app,
  fresh,
  onLock,
}: {
  app: PhoneApp;
  fresh: boolean;
  onLock: (app: PhoneApp) => void;
}) {
  const { t } = useTranslation();
  const { id, name } = app;
  const added = useSettings((settings) => settings.addedApps.find((other) => other.id === id));
  const always = APPS.some((other) => other.id === id);
  const leaves = added?.freeFrom !== undefined;

  const takeOff = () => {
    if (fresh) {
      undoLock(id);
      return;
    }
    ask({
      title: t("apps.offTitle", { app: name }),
      text: t("apps.offText"),
      stay: t("common.cancel"),
      go: t("apps.off"),
      onGo: () => freeTomorrow(id),
      pose: { holds: "phone" },
    });
  };

  return (
    <View className="min-h-[60px] flex-row items-center gap-3 py-2">
      <AppIcon app={app} size={40} />
      <View className="flex-1">
        <Text numberOfLines={1} className={`text-ink ${TYPE.title}`}>
          {name}
        </Text>
        {always || leaves ? (
          <Text className={`text-ink-soft ${TYPE.note}`}>{t(always ? "apps.always" : "apps.until")}</Text>
        ) : null}
      </View>
      {always ? null : leaves ? (
        <SmallButton
          title={t("apps.keep")}
          label={t("apps.keepLabel", { app: name })}
          outline
          onPress={() => keepLocked(id)}
        />
      ) : added ? (
        <SmallButton
          title={t("apps.locked")}
          label={`${name}, ${t("apps.locked")}`}
          icon="check"
          outline
          onPress={takeOff}
        />
      ) : (
        <SmallButton
          title={t("apps.lock")}
          label={t("apps.lockLabel", { app: name })}
          onPress={() => onLock(app)}
        />
      )}
    </View>
  );
}
