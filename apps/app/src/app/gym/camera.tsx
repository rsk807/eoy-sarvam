import { useMutation } from "@tanstack/react-query";
import { CameraView, useCameraPermissions } from "expo-camera";
import type { CameraType } from "expo-camera";
import { launchImageLibraryAsync } from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, Text, View } from "react-native";

import { TYPE, useGoBack } from "@/design";
import { suggestWorkout } from "@/mock/workouts";
import { useSettings } from "@/settings";
import { countdownText } from "@/time";
import { Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

const LIGHT = "#F3F5F8";
const FILL = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;
const CORNERS = [
  "left-0 top-0 rounded-tl-xl border-l-2 border-t-2",
  "right-0 top-0 rounded-tr-xl border-r-2 border-t-2",
  "bottom-0 left-0 rounded-bl-xl border-b-2 border-l-2",
  "bottom-0 right-0 rounded-br-xl border-b-2 border-r-2",
];

function DarkButton({
  icon,
  label,
  size = "small",
  active = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  size?: "small" | "large";
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={size === "small" ? 4 : 0}
      onPress={onPress}
      className={`items-center justify-center rounded-full border border-white/10 bg-[#141720] active:opacity-70 ${size === "small" ? "h-10 w-10" : "h-12 w-12"}`}
    >
      <Icon name={icon} color={active ? "#FBBF24" : LIGHT} />
    </Pressable>
  );
}

/** Fills the viewfinder when there is no picture to show. */
function Problem({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-4 p-6">
      <Icon name="camera" size={32} color={LIGHT} />
      <Text accessibilityLiveRegion="polite" className={`text-center text-[#F3F5F8] ${TYPE.body}`}>
        {text}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        className="h-12 items-center justify-center rounded-full bg-white px-6 active:opacity-80"
      >
        <Text className={`text-ink ${TYPE.labelLarge}`}>{action}</Text>
      </Pressable>
    </View>
  );
}

function Frame({ seconds, ready }: { seconds: number; ready: boolean }) {
  return (
    <View pointerEvents="none" className="items-center justify-between p-5" style={FILL}>
      <LinearGradient
        colors={["rgba(11,13,19,0.7)", "rgba(11,13,19,0)", "rgba(11,13,19,0.8)"]}
        style={FILL}
      />
      <View className="rounded-full border border-white/10 bg-[#0B0D13]/85 px-3 py-2">
        <Text className="font-code-soft text-[12px] leading-4 text-[#F3F5F8]">
          Workout done · {countdownText(seconds)}
        </Text>
      </View>
      <View className="h-64 w-64 items-center justify-center">
        {CORNERS.map((corner) => (
          <View key={corner} className={`absolute h-8 w-8 border-[#FBBF24] ${corner}`} />
        ))}
        <View className="rounded-full border border-white/15 bg-[#0B0D13]/85 px-3.5 py-2">
          <Text className="font-strong text-[12px] leading-4 text-[#FBBF24]">
            {ready ? "Ready to verify" : "Starting camera"}
          </Text>
        </View>
      </View>
      <View className="rounded-full border border-white/10 bg-[#0B0D13]/85 px-3.5 py-2">
        <Text className="text-center font-body text-[12px] leading-4 text-[#F3F5F8]">
          Frame your mat or workout space clearly
        </Text>
      </View>
    </View>
  );
}

export default function GymCameraScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  // Android keeps the camera busy for as long as its view exists.
  const focused = useIsFocused();
  const seconds = Number(useLocalSearchParams<{ seconds?: string }>().seconds ?? 0);
  const workout = suggestWorkout(useSettings(({ gym }) => gym));
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [facing, setFacing] = useState<CameraType>("back");
  const [flash, setFlash] = useState(false);
  const [status, setStatus] = useState<"starting" | "ready" | "failed">("starting");
  const [attempt, setAttempt] = useState(0);

  const openProof = (photo: string) => router.push({ pathname: "/gym/proof", params: { photo, seconds } });

  const capture = useMutation({
    mutationFn: async () => {
      const picture = await camera.current?.takePictureAsync({ quality: 0.5 });
      if (!picture) {
        throw new Error("The camera gave no picture");
      }
      return picture.uri;
    },
    onSuccess: openProof,
  });
  const pick = useMutation({
    mutationFn: async () => {
      const { assets } = await launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.5 });
      return assets?.[0]?.uri;
    },
    onSuccess: (uri) => {
      if (uri) {
        openProof(uri);
      }
    },
  });

  const restart = () => {
    setStatus("starting");
    setAttempt(attempt + 1);
  };

  const allow = async () => {
    if (permission?.canAskAgain === false) {
      await Linking.openSettings();
    } else {
      await requestPermission();
    }
  };

  const showCamera = focused && permission?.granted === true && status !== "failed";
  const error = capture.isError
    ? "That photo didn't work. Try again."
    : pick.isError
      ? "Couldn't open your photos. Try again."
      : undefined;

  return (
    <SafeArea className="flex-1 bg-[#0B0D13]">
      {focused ? <StatusBar style="light" /> : null}
      <View className="flex-1 px-5 pb-8 pt-6">
        <View className="flex-row items-center justify-between gap-2">
          <DarkButton icon="x" label="Close camera" onPress={goBack} />
          <View className="shrink flex-row items-center gap-2 rounded-full border border-white/10 bg-[#141720] px-3.5 py-1.5">
            <View className="h-2 w-2 rounded-full bg-[#FBBF24]" />
            <Text numberOfLines={1} className="shrink font-strong text-[12px] leading-4 text-[#F3F5F8]">
              Proof Check · {workout.name}
            </Text>
          </View>
          <DarkButton
            icon={flash ? "zap" : "zap-off"}
            active={flash}
            label={flash ? "Turn flash off" : "Turn flash on"}
            onPress={() => setFlash(!flash)}
          />
        </View>

        <View className="my-6 flex-1 overflow-hidden rounded-3xl border border-white/10 bg-[#141720]">
          {showCamera ? (
            <>
              <CameraView
                key={attempt}
                ref={camera}
                style={FILL}
                facing={facing}
                flash={flash ? "on" : "off"}
                onCameraReady={() => setStatus("ready")}
                onMountError={() => setStatus("failed")}
              />
              <Frame seconds={seconds} ready={status === "ready"} />
            </>
          ) : permission === null ? (
            <ActivityIndicator color={LIGHT} size="large" className="flex-1" />
          ) : permission.granted ? (
            status === "failed" ? (
              <Problem text="The camera didn't start." action="Try again" onPress={restart} />
            ) : null
          ) : (
            <Problem
              text="Allow the camera to take a photo of your workout. The photo is deleted after the check."
              action={permission.canAskAgain ? "Allow camera" : "Open settings"}
              onPress={() => void allow()}
            />
          )}
        </View>

        {error ? (
          <Text
            accessibilityLiveRegion="polite"
            className={`-mt-3 mb-3 text-center text-[#F3F5F8] ${TYPE.note}`}
          >
            {error}
          </Text>
        ) : null}

        <View className="flex-row items-center justify-between px-4">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose a photo"
            onPress={() => pick.mutate()}
            className="h-12 w-12 items-center justify-center rounded-xl border border-white/20 bg-[#141720] active:opacity-70"
          >
            <Icon name="images" color={LIGHT} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Take the photo"
            accessibilityState={{ disabled: !showCamera || status !== "ready", busy: capture.isPending }}
            disabled={!showCamera || status !== "ready" || capture.isPending}
            onPress={() => capture.mutate()}
            className={`h-20 w-20 rounded-full border-4 border-white p-1 active:opacity-80 ${showCamera && !capture.isPending ? "" : "opacity-50"}`}
          >
            <View className="flex-1 rounded-full bg-white" />
          </Pressable>
          <DarkButton
            icon="switch-camera"
            label="Flip camera"
            size="large"
            onPress={() => setFacing(facing === "back" ? "front" : "back")}
          />
        </View>
      </View>
    </SafeArea>
  );
}
