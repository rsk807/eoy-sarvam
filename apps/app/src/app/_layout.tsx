import "../global.css";
import "@/i18n";
import { BricolageGrotesque_600SemiBold } from "@expo-google-fonts/bricolage-grotesque/600SemiBold";
import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque/700Bold";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { JetBrainsMono_500Medium } from "@expo-google-fonts/jetbrains-mono/500Medium";
import { JetBrainsMono_700Bold } from "@expo-google-fonts/jetbrains-mono/700Bold";
import { Newsreader_400Regular } from "@expo-google-fonts/newsreader/400Regular";
import { Newsreader_700Bold } from "@expo-google-fonts/newsreader/700Bold";
import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { preventAutoHideAsync } from "expo-splash-screen";
import { HeroUINativeProvider } from "heroui-native";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { AppState } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { AppLock } from "@/app-lock";
import { Ask } from "@/ask";
import { syncBlocker, syncWords } from "@/blocker";
import { sendCalls } from "@/claims";
import { useColor } from "@/colors";
import { Cover } from "@/cover";
import { Live } from "@/live";
import { syncApps } from "@/locked-apps";
import { recoverUnlock } from "@/me";
import { Reminders } from "@/reminder-planner";
import { useSession } from "@/session";
import { useSettings } from "@/settings";
import { Splash } from "@/splash";
import { SystemBars, ThemeFade } from "@/theme";
import { useTries } from "@/tries";
import { Widget } from "@/widget";

void preventAutoHideAsync();

const queryClient = new QueryClient();

/** Leaves the screen underneath visible. The sheet slides in by itself, and the water grows out of its card. */
const SHEET = {
  presentation: "transparentModal",
  animation: "fade",
  contentStyle: { backgroundColor: "transparent" },
} as const;

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
    Newsreader_400Regular,
    Newsreader_700Bold,
  });
  const { t } = useTranslation();
  const status = useSession((session) => session.status);
  const onboarded = useSettings((settings) => settings.onboarded);
  const canvas = useColor("canvas");
  const signedIn = status === "signedIn";
  // Where a blocked screen sends people, so nobody gets stuck partway through setup.
  const start = !signedIn ? "welcome" : onboarded ? "(tabs)" : "setup/permissions";
  const ready = (fontsLoaded || fontError !== null) && status !== "loading";

  useEffect(() => {
    void useSession.getState().restore();
    useTries.getState().read();
    const subscription = AppState.addEventListener("change", (state) => {
      focusManager.setFocused(state === "active");
      if (state === "active") {
        useTries.getState().read();
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!signedIn || !onboarded) {
      return undefined;
    }
    syncBlocker(t);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        syncWords(t);
        syncApps();
      }
    });
    return () => subscription.remove();
  }, [signedIn, onboarded, t]);

  useEffect(() => {
    if (signedIn) {
      // The purchase stays pending, and the next one tries again first.
      recoverUnlock().catch(() => undefined);
      // The calls stay saved, and the call screen tries again.
      sendCalls().catch(() => undefined);
    }
  }, [signedIn]);

  if (!ready) {
    return null;
  }

  return (
    <GestureHandlerRootView className="flex-1 bg-canvas">
      <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          <HeroUINativeProvider>
            <SystemBars />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: canvas } }}>
              <Stack.Protected guard={!signedIn} redirectTo={start}>
                <Stack.Screen name="welcome" />
                <Stack.Screen name="handle" options={{ animation: "fade" }} />
              </Stack.Protected>
              <Stack.Protected guard={signedIn && !onboarded} redirectTo={start}>
                <Stack.Screen name="setup/permissions" />
                <Stack.Screen name="setup/gym" />
                <Stack.Screen name="setup/family" />
                <Stack.Screen name="setup/ready" />
                <Stack.Screen name="setup/how-it-works" options={{ animation: "fade" }} />
              </Stack.Protected>
              <Stack.Protected guard={signedIn && onboarded} redirectTo={start}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="body" />
                <Stack.Screen name="water" options={{ ...SHEET, animation: "none" }} />
                <Stack.Screen name="quick-add" options={SHEET} />
                <Stack.Screen name="read/index" />
                <Stack.Screen name="read/book/[bookId]" />
                <Stack.Screen name="read/[id]/index" />
                <Stack.Screen name="read/[id]/quiz" />
                <Stack.Screen name="call" />
                <Stack.Screen name="family" />
                <Stack.Screen name="challenge/new" />
                <Stack.Screen name="challenge/[id]" options={{ animation: "fade" }} />
                <Stack.Screen name="gym/index" />
                <Stack.Screen name="gym/prove" />
                <Stack.Screen name="maths/index" />
                <Stack.Screen name="maths/play" />
                <Stack.Screen name="todo/new" options={SHEET} />
                <Stack.Screen name="todo/[id]" />
                <Stack.Screen name="blocked" options={{ animation: "fade" }} />
                <Stack.Screen name="buy" options={{ animation: "fade" }} />
                <Stack.Screen name="unlocked" options={{ animation: "fade" }} />
                <Stack.Screen name="agent-finished" options={{ animation: "fade" }} />
                <Stack.Screen name="notifications" />
                <Stack.Screen name="how-it-works" options={{ animation: "fade" }} />
                <Stack.Screen name="about" />
                <Stack.Screen name="week" />
                <Stack.Screen name="apps" />
                <Stack.Screen name="cat" options={{ animation: "fade" }} />
                <Stack.Screen name="glass-size" options={SHEET} />
              </Stack.Protected>
              <Stack.Protected guard={signedIn} redirectTo={start}>
                <Stack.Screen name="setup/pair" />
              </Stack.Protected>
            </Stack>
            {signedIn && onboarded ? <Cover /> : null}
            {signedIn && onboarded ? <Live /> : null}
            <Reminders active={signedIn && onboarded} />
            <Widget active={signedIn} />
            <Ask />
            {signedIn ? <AppLock /> : null}
            <ThemeFade />
            <Splash />
          </HeroUINativeProvider>
        </QueryClientProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
