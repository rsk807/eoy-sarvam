import "../global.css";
import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque/700Bold";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { JetBrainsMono_700Bold } from "@expo-google-fonts/jetbrains-mono/700Bold";
import { Newsreader_400Regular } from "@expo-google-fonts/newsreader/400Regular";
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

import { AppLock } from "@/app-lock";
import { syncBlocker } from "@/blocker";
import { recoverUnlock } from "@/me";
import { useSession } from "@/session";
import { useSettings } from "@/settings";
import { UpdateScreen } from "@/update-screen";

void preventAutoHideAsync();

const queryClient = new QueryClient();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_700Bold,
    DMSans_400Regular,
    DMSans_600SemiBold,
    JetBrainsMono_700Bold,
    Newsreader_400Regular,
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
    if (signedIn) {
      // Offline is fine: the purchase stays pending, and the next one tries again first.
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
                <Stack.Screen name="passkey" />
              </Stack.Protected>
              <Stack.Protected guard={signedIn && !onboarded} redirectTo={start}>
                <Stack.Screen name="setup/permissions" />
              </Stack.Protected>
              <Stack.Protected guard={signedIn && onboarded} redirectTo={start}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="read/index" />
                <Stack.Screen name="read/[id]/index" />
                <Stack.Screen name="read/[id]/quiz" />
                <Stack.Screen name="blocked" options={{ animation: "fade" }} />
                <Stack.Screen name="buy" options={{ animation: "slide_from_bottom" }} />
                <Stack.Screen name="unlocked" options={{ animation: "fade" }} />
              </Stack.Protected>
              <Stack.Protected guard={signedIn} redirectTo={start}>
                <Stack.Screen name="setup/pair" />
              </Stack.Protected>
            </Stack>
            {signedIn ? <AppLock /> : null}
            <UpdateScreen />
          </HeroUINativeProvider>
        </QueryClientProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
