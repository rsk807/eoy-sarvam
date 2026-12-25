import { ActivityIndicator, Pressable } from "react-native";

import { Icon } from "@/ui";
import type { useVoice } from "@/voice";

/** Tap to record, and tap again to turn the recording into text. */
export function VoiceButton({
  label,
  size,
  voice: { isRecording, isBusy, toggle },
}: {
  label: string;
  size: 36 | 40;
  voice: ReturnType<typeof useVoice>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isRecording ? "Stop recording" : label}
      accessibilityState={{ busy: isBusy, disabled: isBusy }}
      disabled={isBusy}
      hitSlop={(48 - size) / 2}
      onPress={toggle}
      className={`items-center justify-center rounded-full active:opacity-70 ${isRecording ? "bg-bad" : "bg-ink"}`}
      style={{ width: size, height: size }}
    >
      {isBusy ? (
        <ActivityIndicator size="small" color="#FFFFFF" />
      ) : (
        <Icon name={isRecording ? "square" : "mic"} size={size / 2} color="#FFFFFF" filled={isRecording} />
      )}
    </Pressable>
  );
}
