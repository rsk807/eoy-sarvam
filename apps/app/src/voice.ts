import { useMutation } from "@tanstack/react-query";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { useState } from "react";

import { FriendlyError } from "@/me";
import { transcribe } from "@/mock/ai";
import { deleteTempFile } from "@/temp-file";

/** Records what the user says and turns it into text. The recording is deleted right after. */
export const useVoice = (kind: Parameters<typeof transcribe>[1], onText: (text: string) => void) => {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const { isRecording, durationMillis } = useAudioRecorderState(recorder);
  const [recorded, setRecorded] = useState(0);

  const start = useMutation({
    mutationFn: async () => {
      if (!(await requestRecordingPermissionsAsync()).granted) {
        throw new FriendlyError("Allow the microphone in your phone's settings, or type instead.");
      }
      try {
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        recorder.record();
      } catch {
        throw new FriendlyError("The recording didn't start. Try again, or type instead.");
      }
    },
  });

  const stop = useMutation({
    mutationFn: async () => {
      setRecorded(Math.round(durationMillis / 1000));
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const { uri } = recorder;
      if (!uri) {
        throw new FriendlyError("The recording is empty. Try again, or type instead.");
      }
      try {
        return await transcribe(uri, kind);
      } finally {
        deleteTempFile(uri);
      }
    },
    onSuccess: onText,
  });

  return {
    isRecording,
    seconds: isRecording ? Math.floor(durationMillis / 1000) : recorded,
    isBusy: start.isPending || stop.isPending,
    isWriting: stop.isPending,
    error: start.error ?? stop.error,
    toggle: () => {
      if (isRecording) {
        stop.mutate();
      } else {
        stop.reset();
        start.mutate();
      }
    },
  };
};
