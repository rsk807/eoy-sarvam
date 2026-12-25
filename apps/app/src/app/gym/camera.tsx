import { useMutation } from "@tanstack/react-query";
import { CameraView, useCameraPermissions } from "expo-camera";
import type { CameraType } from "expo-camera";
import { launchImageLibraryAsync } from "expo-image-picker";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, Text, View } from "react-native";

import { PageHeader, TYPE } from "@/design";
import { suggestWorkout } from "@/mock/workouts";
import { useSettings } from "@/settings";
import { countdownText } from "@/time";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";
import type { IconName } from "@/ui";

const FILL = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;
const CORNERS = [
  "left-0 top-0 rounded-tl-xl border-l-[3px] border-t-[3px]",
  "right-0 top-0 rounded-tr-xl border-r-[3px] border-t-[3px]",
  "bottom-0 left-0 rounded-bl-xl border-b-[3px] border-l-[3px]",
  "bottom-0 right-0 rounded-br-xl border-b-[3px] border-r-[3px]",
];

/** A round button with its name under it, beside the shutter. */
function SideButton({
  icon,
  title,
  label,
  onPress,
}: {
  icon: IconName;
  title: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="w-16 items-center gap-1 active:opacity-70"
    >
      <View className="h-12 w-12 items-center justify-center rounded-full border border-b-2 border-line bg-card">
        <Icon name={icon} />
      </View>
      <Text className={`text-ink-soft ${TYPE.label}`}>{title}</Text>
    </Pressable>
  );
}

/** Fills the viewfinder when there is no picture to show. */
function Problem({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-4 p-6">
      <View className="h-14 w-14 items-center justify-center rounded-2xl bg-strength-soft">
        <Icon name="camera" size={26} color="#B45309" />
      </View>
      <Text accessibilityLiveRegion="polite" className={`text-center text-ink-soft ${TYPE.body}`}>
        {text}
      </Text>
      <Button title={action} onPress={onPress} />
    </View>
  );
}

function Guide({ ready, seconds }: { ready: boolean; seconds: number }) {
  return (
    <View pointerEvents="none" className="justify-end p-4" style={FILL}>
      {seconds > 0 ? (
        <View className="absolute left-4 top-4 h-11 flex-row items-center gap-1.5 rounded-full bg-ink/60 px-3.5">
          <Icon name="clock" size={14} color="#FFFFFF" />
          <Text className="font-code text-[12px] leading-4 text-white">{countdownText(seconds)}</Text>
        </View>
      ) : null}
      <View className="mb-4 flex-1 px-2 pt-16">
        <View className="flex-1">
          {CORNERS.map((corner) => (
            <View key={corner} className={`absolute h-7 w-7 border-white/80 ${corner}`} />
          ))}
        </View>
      </View>
      <View className="self-center rounded-full bg-ink/60 px-3.5 py-1.5">
        <Text className={`text-center text-white ${TYPE.label}`}>
          {ready ? "Fit your mat or weights in the frame" : "Starting camera"}
        </Text>
      </View>
    </View>
  );
}

export default function GymCameraScreen() {
  const router = useRouter();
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

  const openProof = (photo: string) =>
    router.navigate({ pathname: "/gym/proof", params: { photo, seconds } });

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
  const canCapture = showCamera && status === "ready" && !capture.isPending;
  const error = capture.isError
    ? "That photo didn't work. Try again."
    : pick.isError
      ? "Couldn't open your photos. Try again."
      : undefined;

  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-1 gap-4 px-5 pb-6 pt-6">
        <View>
          <PageHeader title="Workout Photo" size="large" />
          <Text numberOfLines={1} className={`-mt-1 ml-12 text-ink-soft ${TYPE.note}`}>
            {workout.name}
          </Text>
        </View>

        <View className="flex-1 overflow-hidden rounded-[24px] border border-line bg-sand">
          {showCamera ? (
            <>
              <CameraView
                key={attempt}
                ref={camera}
                style={FILL}
                facing={facing}
                // The torch lights up at once. The flash only fires with the photo, which looks broken.
                enableTorch={flash && facing === "back"}
                onCameraReady={() => setStatus("ready")}
                onMountError={() => setStatus("failed")}
              />
              <Guide ready={status === "ready"} seconds={seconds} />
              {facing === "back" ? (
                <Pressable
                  accessibilityRole="switch"
                  accessibilityLabel="Flash"
                  accessibilityState={{ checked: flash }}
                  hitSlop={6}
                  onPress={() => setFlash(!flash)}
                  className={`absolute right-4 top-4 h-11 w-11 items-center justify-center rounded-full active:opacity-80 ${flash ? "bg-[#FBBF24]" : "bg-ink/60"}`}
                >
                  <Icon name={flash ? "zap" : "zap-off"} color={flash ? "#111318" : "#FFFFFF"} />
                </Pressable>
              ) : null}
            </>
          ) : permission === null ? (
            <ActivityIndicator color="#111318" size="large" className="flex-1" />
          ) : permission.granted ? (
            status === "failed" ? (
              <Problem text="The camera didn't start." action="Try again" onPress={restart} />
            ) : null
          ) : (
            <Problem
              text="Allow the camera to take a photo of your workout."
              action={permission.canAskAgain ? "Allow camera" : "Open settings"}
              onPress={() => void allow()}
            />
          )}
        </View>

        {error ? <ErrorText>{error}</ErrorText> : null}

        <View className="flex-row items-center justify-between px-6">
          <SideButton icon="images" title="Photos" label="Choose a photo" onPress={() => pick.mutate()} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Take the photo"
            accessibilityState={{ disabled: !canCapture, busy: capture.isPending }}
            disabled={!canCapture}
            onPress={() => capture.mutate()}
            className={`h-20 w-20 rounded-full border-[3px] border-ink p-1 active:opacity-80 ${canCapture ? "" : "opacity-40"}`}
          >
            <View className="flex-1 items-center justify-center rounded-full bg-ink">
              {capture.isPending ? <ActivityIndicator color="#FFFFFF" /> : null}
            </View>
          </Pressable>
          <SideButton
            icon="switch-camera"
            title="Flip"
            label="Flip camera"
            onPress={() => setFacing(facing === "back" ? "front" : "back")}
          />
        </View>

        <View className="flex-row items-center justify-center gap-1.5">
          <Icon name="lock" size={14} color="#15803D" />
          <Text className={`text-ink-soft ${TYPE.note}`}>Deleted right after it is checked</Text>
        </View>
      </View>
    </SafeArea>
  );
}
