import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";

import type { Me } from "@/me";
import { APPS, useSettings } from "@/settings";
import { clockText, useNow } from "@/time";

type Params = { app?: string; package?: string };

/** The app that the blocker stopped. It is missing when the screen was opened from inside this app. */
export const useBlockedApp = () => {
  const { t } = useTranslation();
  const { app, package: id } = useLocalSearchParams<Params>();
  const unguarded = useSettings((settings) => settings.unguarded);
  const name = app ?? APPS.find((known) => known.id === id)?.name;
  const guarded = APPS.length - unguarded.length;
  return {
    name,
    guarded,
    /** Such as "Instagram is paused" or "3 apps are paused". */
    pausedText: name ? t("common.appPaused", { name }) : t("common.appsPaused", { count: guarded }),
    /** What the unlock screens need to know about the app. */
    target: { ...(app ? { app } : null), ...(id ? { package: id } : null) },
  };
};

/** How long the agent has been working, as 00:14:22. Undefined while it is idle or unknown. */
export const useFocusClock = (me: Me | undefined) => {
  const now = useNow();
  if (!me?.agent.working || !me.agent.since) {
    return undefined;
  }
  return clockText((now - new Date(me.agent.since).getTime()) / 1000).padStart(8, "00:00:00");
};
