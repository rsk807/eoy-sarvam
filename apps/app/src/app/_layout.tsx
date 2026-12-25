import "../global.css";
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
import { hideAsync, preventAutoHideAsync } from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { HeroUINativeProvider } from "heroui-native";
import { useEffect } from "react";
import { AppState } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { restoreNudges } from "@/alert-settings";
import { AppLock } from "@/app-lock";
import { syncBlocker } from "@/blocker";
import { recoverUnlock } from "@/me";
import { ReminderTaps } from "@/reminder-taps";
import { useSession } from "@/session";
import { useSettings } from "@/settings";
import { Splash } from "@/splash";
import { UpdateScreen } from "@/update-screen";

void preventAutoHideAsync();

const queryClient = new QueryClient();

/** Leaves the screen underneath visible. The sheet slides in by itself. */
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
  const status = useSession((session) => session.status);
  const { onboarded, unguarded } = useSettings();
  const signedIn = status === "signedIn";
  // Where a blocked screen sends people, so nobody gets stuck partway through setup.
  const start = !signedIn ? "welcome" : onboarded ? "(tabs)" : "setup/permissions";
  const ready = (fontsLoaded || fontError !== null) && status !== "loading";

  useEffect(() => {
    void useSession.getState().restore();
    const subscription = AppState.addEventListener("change", (state) => {
      focusManager.setFocused(state === "active");
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (ready) {
      void hideAsync();
    }
  }, [ready]);

  useEffect(() => {
    if (signedIn && onboarded) {
      syncBlocker(unguarded);
    }
  }, [signedIn, onboarded, unguarded]);

  useEffect(() => {
    if (signedIn && onboarded) {
      restoreNudges().catch((error: unknown) => {
        console.warn("The daily reminders were not planned:", error);
      });
    }
  }, [signedIn, onboarded]);

  useEffect(() => {
    if (signedIn) {
      // The purchase stays pending, and the next one tries again first.
      recoverUnlock().catch(() => undefined);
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
            {/* Before the screens, so a dark screen can ask for light icons and win. */}
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#F7F6F2" } }}>
              <Stack.Protected guard={!signedIn} redirectTo={start}>
                <Stack.Screen name="welcome" />
                <Stack.Screen name="handle" />
              </Stack.Protected>
              <Stack.Protected guard={signedIn && !onboarded} redirectTo={start}>
                <Stack.Screen name="setup/permissions" />
                <Stack.Screen name="setup/gym" />
                <Stack.Screen name="setup/family" />
                <Stack.Screen name="setup/ready" />
              </Stack.Protected>
              <Stack.Protected guard={signedIn && onboarded} redirectTo={start}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="quick-add" options={SHEET} />
                <Stack.Screen name="read/index" />
                <Stack.Screen name="read/[id]/intro" />
                <Stack.Screen name="read/[id]/index" />
                <Stack.Screen name="read/[id]/quiz" />
                <Stack.Screen name="skill/index" />
                <Stack.Screen name="skill/[id]/index" />
                <Stack.Screen name="skill/[id]/quiz" />
                <Stack.Screen name="gym/index" />
                <Stack.Screen name="gym/camera" options={{ animation: "fade" }} />
                <Stack.Screen name="gym/proof" />
                <Stack.Screen name="call" />
                <Stack.Screen name="reward" options={{ animation: "fade" }} />
                <Stack.Screen name="retry" options={{ animation: "fade" }} />
                <Stack.Screen name="water" />
                <Stack.Screen name="todos/new" options={SHEET} />
                <Stack.Screen name="todos/schedule" />
                <Stack.Screen name="todos/[id]/ring" options={{ animation: "fade" }} />
                <Stack.Screen name="todos/[id]/proof" />
                <Stack.Screen name="notifications" />
                <Stack.Screen name="settings/gym" />
                <Stack.Screen name="settings/family" />
                <Stack.Screen name="settings/apps" />
                <Stack.Screen name="settings/notifications" />
                <Stack.Screen name="blocked" options={{ animation: "fade" }} />
                <Stack.Screen name="buy" options={SHEET} />
                <Stack.Screen name="unlocked" options={{ animation: "fade" }} />
                <Stack.Screen name="agent-finished" options={{ animation: "fade" }} />
              </Stack.Protected>
              <Stack.Protected guard={signedIn} redirectTo={start}>
                <Stack.Screen name="setup/pair" />
              </Stack.Protected>
            </Stack>
            {signedIn && onboarded ? <ReminderTaps /> : null}
            {signedIn ? <AppLock /> : null}
            <Splash />
            <UpdateScreen />
          </HeroUINativeProvider>
        </QueryClientProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
