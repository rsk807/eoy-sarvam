import { useMutation } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { CARD, PageHeader, TYPE } from "@/design";
import { messageOf } from "@/me";
import { verifyWorkout } from "@/mock/ai";
import { GYM_REWARD } from "@/rewards";
import { deleteTempFile } from "@/temp-file";
import { clockText } from "@/time";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";
import { useVoice } from "@/voice";
import { VoiceButton } from "@/voice-button";
import { useWorkout } from "@/workout";

const BARS = [12, 20, 16, 24, 12, 20, 16, 24, 12, 20, 16, 12, 12];
const PHOTO_HEIGHT = 120;

function WaveBar({ height, state }: { height: number; state: "empty" | "recording" | "done" }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (state === "recording") {
      scale.set(withRepeat(withTiming(0.4, { duration: 250 + height * 12 }), -1, true));
    } else {
      cancelAnimation(scale);
      scale.set(withTiming(1));
    }
  }, [state, height, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: scale.get() }] }));
  return (
    <Animated.View style={style}>
      <View
        className={`w-1 rounded-full ${state === "empty" ? "bg-line-deep" : "bg-mind"}`}
        style={{ height }}
      />
    </Animated.View>
  );
}

function ScanBeam() {
  const top = useSharedValue(4);
  useEffect(() => {
    top.set(
      withRepeat(
        withTiming(PHOTO_HEIGHT - 12, { duration: 900, easing: Easing.inOut(Easing.quad) }),
        -1,
        true,
      ),
    );
  }, [top]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: top.get() }] }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: 0 }, style]}>
      <View className="h-1 bg-[#D97706]" />
    </Animated.View>
  );
}

function VoiceCard({ log, onChange }: { log: string; onChange: (log: string) => void }) {
  const voice = useVoice("workout", onChange);
  const recorded = voice.seconds > 0;
  const barState = voice.isRecording ? "recording" : recorded ? "done" : "empty";
  return (
    <View className={`gap-2 p-4 ${CARD}`}>
      <View className="min-h-6 flex-row items-center justify-between gap-2">
        <Text className={`text-ink ${TYPE.title}`}>1. Voice Workout Log</Text>
        {voice.isRecording || recorded ? (
          <View className="rounded-full bg-health-soft px-2 py-1">
            <Text className={`text-good ${TYPE.label}`} style={{ fontVariant: ["tabular-nums"] }}>
              {clockText(voice.seconds)} {voice.isRecording ? "recording" : "recorded"}
            </Text>
          </View>
        ) : null}
      </View>
      <View className="flex-row items-center gap-2 rounded-2xl bg-sand p-2">
        <VoiceButton label="Record your workout log" size={40} voice={voice} />
        <View className="h-7 flex-row items-center gap-1">
          {BARS.map((height, index) => (
            <WaveBar key={index} height={height} state={barState} />
          ))}
        </View>
        <Text numberOfLines={1} className={`flex-1 text-right text-ink-soft ${TYPE.note}`}>
          {voice.isWriting
            ? "Writing it down"
            : voice.isRecording
              ? "Tap to stop"
              : recorded
                ? ""
                : "Tap to speak"}
        </Text>
      </View>
      <TextInput
        value={log}
        onChangeText={onChange}
        multiline
        maxLength={300}
        placeholder="Say or type what you did"
        placeholderTextColor="#5A6070"
        accessibilityLabel="Workout log"
        className={`min-h-12 rounded-2xl border border-line bg-canvas p-3 text-ink ${TYPE.note}`}
      />
      {voice.error ? <ErrorText>{messageOf(voice.error)}</ErrorText> : null}
    </View>
  );
}

function PhotoCard({
  photo,
  checking,
  onCamera,
}: {
  photo: string | undefined;
  checking: boolean;
  onCamera: () => void;
}) {
  return (
    <View className={`gap-2 p-4 ${CARD}`}>
      <Text className={`text-ink ${TYPE.title}`}>2. Quick Gym Photo</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={photo ? "Retake the photo" : "Take a photo"}
        disabled={checking}
        onPress={onCamera}
        className={`items-center justify-center overflow-hidden rounded-2xl border-2 ${photo ? "border-[#D97706]" : "border-line bg-sand"}`}
        style={{ height: PHOTO_HEIGHT }}
      >
        {photo ? (
          <>
            <Image
              source={photo}
              contentFit="cover"
              style={{ width: "100%", height: "100%" }}
              accessible={false}
            />
            {checking ? <ScanBeam /> : null}
            <View className="absolute bottom-2 right-2 rounded-full bg-night px-2 py-1">
              <Text className={`text-night-text ${TYPE.label}`}>
                {checking ? "Scanning equipment..." : "Tap to retake"}
              </Text>
            </View>
          </>
        ) : (
          <View className="items-center gap-1">
            <Icon name="camera" />
            <Text className={`text-ink ${TYPE.label}`}>Take a photo</Text>
          </View>
        )}
      </Pressable>
      <View className="flex-row items-center gap-1">
        <Icon name="lock" size={16} color="#15803D" />
        <Text className={`flex-1 text-ink-soft ${TYPE.note}`}>Deleted right after it is checked</Text>
      </View>
    </View>
  );
}

export default function GymProofScreen() {
  const router = useRouter();
  const { photo, seconds = "0" } = useLocalSearchParams<{ photo?: string; seconds?: string }>();
  const [log, setLog] = useState("");
  const endWorkout = useWorkout((state) => state.end);

  const verify = useMutation({
    mutationFn: verifyWorkout,
    onSuccess: ({ verified, reason }) => {
      if (photo) {
        deleteTempFile(photo);
      }
      if (verified) {
        endWorkout();
        router.dismissAll();
        router.navigate({
          pathname: "/reward",
          params: { title: "Great session", currency: "strength", amount: GYM_REWARD, seconds },
        });
      } else {
        router.replace({
          pathname: "/retry",
          params: { reason, to: `/gym/camera?seconds=${seconds}` },
        });
      }
    },
  });

  const openCamera = () => {
    if (photo) {
      deleteTempFile(photo);
    }
    router.dismissTo({ pathname: "/gym/camera", params: { seconds } });
  };

  return (
    <SafeArea className="flex-1 bg-canvas">
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "space-between",
            gap: 12,
            paddingHorizontal: 20,
            paddingTop: 28,
            paddingBottom: 32,
          }}
        >
          <PageHeader size="large" title="Verify Workout" />
          <VoiceCard log={log} onChange={setLog} />
          <PhotoCard photo={photo} checking={verify.isPending} onCamera={openCamera} />
          <View className="gap-3 pt-1">
            {verify.isError ? <ErrorText>{messageOf(verify.error)}</ErrorText> : null}
            <Button
              title={`Verify & Claim +${GYM_REWARD} Strength`}
              busy={verify.isPending}
              disabled={!photo || log.trim() === ""}
              onPress={() => verify.mutate({ log, photo })}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeArea>
  );
}
