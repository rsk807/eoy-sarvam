import type { ConfigContext, ExpoConfig } from "expo/config";

// Two apps that can be installed side by side. app.json describes Main, and this adds what Development changes.
// Main is the default, so an OTA update can never be published with Development settings by accident.
const isDevelopment = process.env.APP_VARIANT === "development";

export default ({ config }: ConfigContext): ExpoConfig => {
  const main = { ...config, name: config.name ?? "", slug: config.slug ?? "" };
  if (!isDevelopment) {
    return main;
  }
  return {
    ...main,
    name: "Dopify Dev",
    // Its own scheme, so the blocker and pairing links open the right app.
    scheme: "stopprocrastinating-dev",
    android: {
      ...main.android,
      package: "com.playcosi.stopprocrastinating.dev",
      adaptiveIcon: { ...main.android?.adaptiveIcon, backgroundColor: "#FFD84D" },
    },
  };
};
