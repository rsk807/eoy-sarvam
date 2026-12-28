import "@/i18n";
import type { TFunction } from "i18next";
import { useEffect } from "react";
import { getI18n, useTranslation } from "react-i18next";
import { requestWidgetUpdate } from "react-native-android-widget";
import type { WidgetInfo, WidgetTaskHandler } from "react-native-android-widget";

import { fetchMe, useMe } from "@/me";
import type { Me } from "@/me";
import { progressOf } from "@/progress";
import { useSession } from "@/session";
import { savedProgress, useSettings } from "@/settings";
import type { Appearance } from "@/settings";
import { WidgetCard } from "@/widget-card";
import type { WidgetTheme } from "@/widget-colors";

/** The same name as in app.json. */
const WIDGET = "Progress";

const draw = (size: WidgetInfo, appearance: Appearance, t: TFunction) => {
  const progress = savedProgress.get();
  const at = Date.now();
  const card = (theme: WidgetTheme) => (
    <WidgetCard progress={progress} at={at} theme={theme} size={size} t={t} />
  );
  return appearance === "system"
    ? { light: card("light"), dark: card("dark") }
    : { light: card(appearance), dark: null };
};

const redraw = (appearance: Appearance, t: TFunction) =>
  requestWidgetUpdate({ widgetName: WIDGET, renderWidget: (size) => draw(size, appearance, t) });

/** Asks the server, also while the app is closed. */
const refresh = async () => {
  if (useSession.getState().status === "loading") {
    await useSession.getState().restore();
  }
  if (useSession.getState().status === "signedIn") {
    // Offline, the widget keeps showing what the phone knew last.
    const me = await fetchMe().catch(() => undefined);
    if (me) {
      savedProgress.set(progressOf(me));
    }
  }
  if (useSession.getState().status === "signedOut") {
    savedProgress.clear();
  }
};

/** Android calls this when the widget is added or resized, and every half hour. */
export const drawOnRequest: WidgetTaskHandler = async ({ widgetInfo, widgetAction, renderWidget }) => {
  if (widgetAction === "WIDGET_DELETED") {
    return;
  }
  const show = () => renderWidget(draw(widgetInfo, useSettings.getState().appearance, getI18n().t));
  show();
  if (widgetAction !== "WIDGET_RESIZED") {
    await refresh();
    show();
  }
};

function Keeper({ streak, activeDays, balances }: Pick<Me, "streak" | "activeDays" | "balances">) {
  const { t } = useTranslation();
  const appearance = useSettings((settings) => settings.appearance);
  useEffect(() => {
    savedProgress.set(progressOf({ streak, activeDays, balances }));
    void redraw(appearance, t);
  }, [streak, activeDays, balances, appearance, t]);
  return null;
}

function Forget() {
  const { t } = useTranslation();
  const appearance = useSettings((settings) => settings.appearance);
  useEffect(() => {
    savedProgress.clear();
    void redraw(appearance, t);
  }, [appearance, t]);
  return null;
}

function Follow() {
  const me = useMe(0).data;
  return me ? <Keeper streak={me.streak} activeDays={me.activeDays} balances={me.balances} /> : null;
}

/** Keeps the home screen widget the same as the app, and empty while nobody is signed in. */
export function Widget({ active }: { active: boolean }) {
  return active ? <Follow /> : <Forget />;
}
