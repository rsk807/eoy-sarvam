import { nativeApplicationVersion, nativeBuildVersion } from "expo-application";
import Constants from "expo-constants";
import { isEmbeddedLaunch, updateId } from "expo-updates";

import { formatAppVersion } from "@/about/version-format";

const manifestClientVersion = (): string | null => {
  const extra = Constants.manifest2?.extra;
  if (!extra || typeof extra !== "object") {
    return null;
  }
  const client = extra.expoClient;
  if (!client || typeof client !== "object") {
    return null;
  }
  return typeof client.version === "string" ? client.version : null;
};

/** Fetches the live installed app version, native build number, and active OTA update tag. */
export const getAppVersionLabel = (): string | null =>
  formatAppVersion({
    nativeVersion: nativeApplicationVersion,
    nativeBuild: nativeBuildVersion,
    expoConfigVersion: Constants.expoConfig?.version ?? null,
    manifestVersion: manifestClientVersion(),
    updateId,
    isEmbeddedLaunch,
  });
