import type { ConfigPlugin } from "expo/config-plugins";
import { withProjectBuildGradle } from "expo/config-plugins";

// react-native-passkeys asks for 1.3.0-alpha01. On Android 14 and newer that version uses only the system passkey
// service, which some phones do not have. Newer ones fall back to Google Play services.
const VERSION = "1.6.0";
const LIBRARIES = ["credentials", "credentials-play-services-auth"];

const withPasskeyFallback: ConfigPlugin = (config) =>
  withProjectBuildGradle(config, (gradle) => {
    const names = LIBRARIES.map((name) => `"androidx.credentials:${name}:${VERSION}"`).join(", ");
    // Every module, not only the app: react-native-passkeys must be compiled against the version it runs with.
    gradle.modResults.contents += `
allprojects {
  configurations.configureEach {
    resolutionStrategy.force(${names})
  }
}
`;
    return gradle;
  });

export default withPasskeyFallback;
