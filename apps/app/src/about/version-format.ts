export type AppVersionSource = {
  nativeVersion?: string | null;
  nativeBuild?: string | null;
  expoConfigVersion?: string | null;
  manifestVersion?: string | null;
  updateId?: string | null;
  isEmbeddedLaunch?: boolean;
};

const clean = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
};

const shortOtaId = (updateId: string | null | undefined, isEmbeddedLaunch?: boolean): string | null => {
  if (isEmbeddedLaunch !== false) {
    return null;
  }
  const normalized = clean(updateId)?.replaceAll("-", "");
  return normalized ? normalized.slice(0, 7) : null;
};

/**
 * Formats the running version from native APK metadata, Expo config, and active OTA update state.
 * Prefers the OTA manifest version when running an over-the-air update, and the native APK version
 * (managed remotely by EAS) for embedded/local builds.
 */
export const formatAppVersion = (source: AppVersionSource): string | null => {
  const nativeVersion = clean(source.nativeVersion);
  const expoConfigVersion = clean(source.expoConfigVersion);
  const manifestVersion = clean(source.manifestVersion);

  const version =
    source.isEmbeddedLaunch === false
      ? (expoConfigVersion ?? manifestVersion ?? nativeVersion)
      : (nativeVersion ?? expoConfigVersion ?? manifestVersion);

  if (!version) {
    return null;
  }

  const label = version.startsWith("v") ? version : `v${version}`;
  const build = clean(source.nativeBuild);
  const ota = shortOtaId(source.updateId, source.isEmbeddedLaunch);

  const meta: Array<string> = [];
  if (build && build !== version) {
    meta.push(build);
  }
  if (ota) {
    meta.push(ota);
  }

  return meta.length > 0 ? `${label} (${meta.join(" · ")})` : label;
};
