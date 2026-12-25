import { useMutation } from "@tanstack/react-query";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Alert, Linking, Pressable, Text, TextInput, View } from "react-native";

import { CoinPill } from "@/coins";
import { CARD, Page, PageHeader, TYPE, useGoBack } from "@/design";
import { messageOf } from "@/me";
import { verifyTodo } from "@/mock/ai";
import { deleteTempFile } from "@/temp-file";
import { canStillEarn, useTodos } from "@/todos";
import type { Todo } from "@/todos";
import { Button, COINS, ErrorText, Icon } from "@/ui";
import { useVoice } from "@/voice";
import { VoiceButton } from "@/voice-button";
import { timeText } from "@/when";
import { WorkspaceArt } from "@/workspace-art";

function StepHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-2">
      <Text accessibilityRole="header" className={`text-ink ${TYPE.title}`}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function PhotoStep({ photo, onPhoto }: { photo: string | undefined; onPhoto: (uri?: string) => void }) {
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [live, setLive] = useState(false);

  const open = useMutation({
    mutationFn: async () => {
      onPhoto(undefined);
      const { granted, canAskAgain } = permission?.granted ? permission : await requestPermission();
      if (granted) {
        setLive(true);
      } else if (!canAskAgain) {
        await Linking.openSettings();
      }
    },
  });
  const capture = useMutation({
    mutationFn: async () => {
      const picture = await camera.current?.takePictureAsync({ quality: 0.5 });
      if (!picture) {
        throw new Error("The camera gave no picture");
      }
      setLive(false);
      onPhoto(picture.uri);
    },
  });

  return (
    <View className={`gap-2 p-4 ${CARD}`}>
      <StepHeader title="2. Photo Proof (Optional)">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: open.isPending || capture.isPending }}
          disabled={open.isPending || capture.isPending}
          hitSlop={11}
          onPress={() => (live ? capture.mutate() : open.mutate())}
          className="rounded-full border border-line bg-sand px-2 py-1 active:opacity-70"
        >
          <Text className={`text-ink ${TYPE.label}`}>
            {live ? "Capture" : photo ? "Retake" : "Take photo"}
          </Text>
        </Pressable>
      </StepHeader>
      <View className="h-36 w-full overflow-hidden rounded-2xl border border-line bg-sand">
        {live ? (
          <CameraView ref={camera} style={{ flex: 1 }} facing="back" onMountError={() => setLive(false)} />
        ) : photo ? (
          <Image
            source={{ uri: photo }}
            contentFit="cover"
            style={{ flex: 1 }}
            accessibilityLabel="Your proof photo"
          />
        ) : (
          <>
            <View className="absolute inset-0 justify-center">
              <View style={{ width: "100%", aspectRatio: 360 / 220 }}>
                <WorkspaceArt />
              </View>
            </View>
            <View className="absolute bottom-2 left-2 rounded-full bg-card px-2 py-1">
              <Text className={`text-ink-soft ${TYPE.label}`}>No photo yet</Text>
            </View>
          </>
        )}
      </View>
      {open.isError || capture.isError ? <ErrorText>{"The camera didn't work. Try again."}</ErrorText> : null}
      <View className="flex-row items-center gap-1">
        <Icon name="lock" size={16} color="#15803D" />
        <Text className={`flex-1 text-ink-soft ${TYPE.note}`}>Your photo is deleted after the check</Text>
      </View>
    </View>
  );
}

function ProofForm({ todo }: { todo: Todo }) {
  const router = useRouter();
  const { todos, complete } = useTodos();
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string>();
  const voice = useVoice("todo", setNote);
  const coin = COINS[todo.currency];
  const reward = canStillEarn(todos) ? todo.points : 0;
  const claim = `+${reward} ${coin.label}`;
  const ready = note.trim() !== "" || photo !== undefined;

  // Also runs when the screen closes, so no photo is left on the phone.
  useEffect(() => (photo === undefined ? undefined : () => deleteTempFile(photo)), [photo]);

  const verify = useMutation({
    mutationFn: async () => {
      const verdict = await verifyTodo({ note, photo });
      if (!verdict.verified) {
        router.replace({
          pathname: "/retry",
          params: { title: todo.title, reason: verdict.reason, to: `/todos/${todo.id}/proof` },
        });
        return;
      }
      try {
        await complete(todo.id);
      } catch (error) {
        Alert.alert("Done, but check your reminders", messageOf(error));
      }
      if (reward > 0) {
        router.replace({
          pathname: "/reward",
          params: { title: todo.title, currency: todo.currency, amount: String(reward) },
        });
      } else {
        router.dismissTo("/tasks?board=todos");
      }
    },
  });

  return (
    <>
      <View className="gap-3">
        <PageHeader
          title="Prove Task Done"
          size="large"
          right={<CoinPill currency={todo.currency} points={reward} capped={todo.points > 0} look="code" />}
        />

        <View className="flex-row items-center gap-1 rounded-full border border-line bg-card px-3 py-2">
          <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: coin.color }} />
          <Text numberOfLines={1} className={`flex-1 text-ink ${TYPE.title}`}>
            {todo.title}
            {todo.dueAt === null ? "" : ` · Due ${timeText(new Date(todo.dueAt))}`}
          </Text>
          <Icon name="alarm-clock" size={18} color={coin.color} />
        </View>

        <View className={`gap-2 p-4 ${CARD}`}>
          <StepHeader title="1. Note or Voice Proof">
            {note.trim() ? (
              <View className="rounded-full bg-mind-soft px-2 py-0.5">
                <Text className={`text-mind ${TYPE.label}`}>Ready</Text>
              </View>
            ) : null}
          </StepHeader>
          <View className="flex-row items-center gap-2 rounded-2xl border border-line bg-canvas p-2">
            <TextInput
              value={note}
              onChangeText={setNote}
              multiline
              maxLength={300}
              accessibilityLabel="What you did"
              placeholder="Say what you finished"
              placeholderTextColor="#5A6070"
              className="min-h-10 flex-1 p-0 font-note text-[13px] leading-[18px] text-ink"
              style={{ textAlignVertical: "center" }}
            />
            <VoiceButton label="Record voice proof" size={40} voice={voice} />
          </View>
          {voice.error ? <ErrorText>{messageOf(voice.error)}</ErrorText> : null}
        </View>

        <PhotoStep photo={photo} onPhoto={setPhoto} />

        <View
          accessibilityLiveRegion="polite"
          className={`flex-row items-center justify-center gap-1 rounded-full border px-3 py-2 ${ready ? "border-health/30 bg-health-soft" : "border-line bg-sand"}`}
        >
          <Icon name={ready ? "badge-check" : "pencil"} size={18} color={ready ? "#0D9488" : "#5A6070"} />
          <Text className={`text-center ${ready ? "text-good" : "text-ink-soft"} ${TYPE.label}`}>
            {verify.isPending
              ? "Checking your proof"
              : ready
                ? `Proof added · ${reward > 0 ? `${claim} after the check` : "Ready to check"}`
                : "Add a note or a photo first"}
          </Text>
        </View>
      </View>

      <View className="gap-2 pb-2">
        {verify.isError ? <ErrorText>{"The check didn't work. Try again."}</ErrorText> : null}
        <Button
          title={reward > 0 ? `Verify & Claim ${claim}` : "Verify & Finish"}
          icon="circle-check-big"
          disabled={!ready}
          busy={verify.isPending}
          onPress={() => verify.mutate()}
        />
      </View>
    </>
  );
}

export default function TodoProofScreen() {
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Read once, because the form has to stay while the to-do changes to done.
  const [todo] = useState(() => useTodos.getState().todos.find((item) => item.id === id));
  return (
    <Page padding={16}>
      <View className="flex-1 justify-between gap-3">
        {todo && todo.doneAt === null ? (
          <ProofForm todo={todo} />
        ) : (
          <>
            <PageHeader title="Prove Task Done" size="large" />
            <View className="flex-1 items-center justify-center gap-2">
              <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headline}`}>
                {todo ? "Already done" : "This to-do is gone"}
              </Text>
              {todo ? <Text className={`text-center text-ink-soft ${TYPE.body}`}>{todo.title}</Text> : null}
            </View>
            <Button title="Go back" onPress={goBack} />
          </>
        )}
      </View>
    </Page>
  );
}
