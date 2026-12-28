import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BackButton, TYPE, useGoBack } from "@/design";
import { LockRow, useFreshLocks } from "@/lock-row";
import { oftenLocked, useLockedApps, usePhoneApps } from "@/locked-apps";
import type { PhoneApp } from "@/locked-apps";
import { QueryGate } from "@/me-gate";
import { SearchBox } from "@/search-box";
import { SafeArea } from "@/ui";

type Row = { kind: "title"; key: string; title: string } | { kind: "app"; key: string; app: PhoneApp };

const section = (title: string, apps: ReadonlyArray<PhoneApp>): Array<Row> =>
  apps.length === 0
    ? []
    : [{ kind: "title", key: title, title }, ...apps.map((app): Row => ({ kind: "app", key: app.id, app }))];

function Apps({ onPhone }: { onPhone: ReadonlyArray<PhoneApp> }) {
  const { t } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const { fresh, lock } = useFreshLocks();
  // An app stays in its place when it is locked, so the list does not jump under the finger.
  const [locked] = useState(useLockedApps());
  const [typed, setTyped] = useState("");

  const search = typed.trim().toLowerCase();
  const others = onPhone.filter(({ id }) => !locked.some((app) => app.id === id));
  const often = oftenLocked(others);
  const rows = search
    ? [...locked, ...others].flatMap((app): Array<Row> =>
        app.name.toLowerCase().includes(search) ? [{ kind: "app", key: app.id, app }] : [],
      )
    : [
        ...section(t("apps.locked"), locked),
        ...section(t("apps.often"), often),
        ...section(
          t("apps.others"),
          others.filter((app) => !often.includes(app)),
        ),
      ];
  return (
    <>
      <View className="px-5 pb-1 pt-2">
        <SearchBox
          label={t("apps.search")}
          placeholder={t("apps.search")}
          value={typed}
          onChange={setTyped}
        />
      </View>
      <FlatList
        data={rows}
        keyExtractor={({ key }) => key}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 24 }}
        ListEmptyComponent={
          <Text className={`pt-8 text-center text-ink-soft ${TYPE.body}`}>{t("apps.none")}</Text>
        }
        renderItem={({ item }) =>
          item.kind === "title" ? (
            <Text accessibilityRole="header" className={`pb-1 pt-5 text-ink-soft ${TYPE.labelLarge}`}>
              {item.title}
            </Text>
          ) : (
            <LockRow app={item.app} fresh={fresh.includes(item.app.id)} onLock={lock} />
          )
        }
      />
    </>
  );
}

/** Where they choose which other apps on this phone are locked. */
export default function AppsScreen() {
  const { t } = useTranslation();
  const leave = useGoBack();
  const phoneApps = usePhoneApps();
  return (
    <SafeArea edges={["top"]} className="flex-1 bg-canvas">
      <View className="min-h-[48px] flex-row items-center px-5 pt-2">
        <BackButton onPress={leave} />
        <Text accessibilityRole="header" className={`flex-1 pr-6 text-center text-ink ${TYPE.headline}`}>
          {t("apps.title")}
        </Text>
      </View>
      <QueryGate query={phoneApps}>{(onPhone) => <Apps onPhone={onPhone} />}</QueryGate>
    </SafeArea>
  );
}
