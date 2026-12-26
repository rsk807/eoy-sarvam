import { useMutation } from "@tanstack/react-query";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Directory, File, Paths } from "expo-file-system";
import { Image } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, AppState, Linking, Pressable, Text, View } from "react-native";

import { CoinPill } from "@/coins";
import { RoundButton, TYPE, useGoBack } from "@/design";
import { messageOf } from "@/me";
import { QueryGate } from "@/me-gate";
import { ScenePage } from "@/scene";
import { useLanguage } from "@/settings";
import { dueText, useCheckPhoto, useDeleteTodo, useTodos } from "@/todos";
import type { Todo } from "@/todos";
import { Button, COINS, ErrorText, Icon, SafeArea } from "@/ui";

/** Enough for the AI to see what is there, and quick to send. */
const LONGEST_SIDE = 1000;

const deletePhoto = (uri: string | undefined) => {
  const file = uri === undefined ? undefined : new File(uri);
  if (file?.exists) {
    file.delete();
  }
};

/** Photos left behind when Android closed the app in the middle. */
const deleteOldPhotos = () => {
  const folder = new Directory(Paths.cache, "ImageManipulator");
  if (folder.exists) {
    folder.delete();
  }
};

/** The photo only ever exists as this one small file, which goes when it is replaced or the screen closes. */
const usePhoto = () => {
  const [uri, setUri] = useState<string>();
  const open = useRef(false);
  useEffect(() => {
    open.current = true;
    deleteOldPhotos();
    return () => {
      open.current = false;
    };
  }, []);
  useEffect(() => () => deletePhoto(uri), [uri]);
  const setPhoto = (next: string | undefined) => {
    if (open.current) {
      setUri(next);
    } else {
      deletePhoto(next);
    }
  };
  return [uri, setPhoto] as const;
};

function AllowCamera({ canAsk, onAsk }: { canAsk: boolean; onAsk: () => void }) {
  const { t } = useTranslation();
  return (
    <View className="flex-1 items-center justify-center gap-4 px-6">
      <Icon name="camera" size={32} color="night-text" />
      <Text className={`text-center text-night-text ${TYPE.body}`}>{t("todos.cameraWhy")}</Text>
      <Button
        title={t(canAsk ? "todos.allowCamera" : "common.openSettings")}
        kind="secondary"
        onPress={canAsk ? onAsk : () => void Linking.openSettings()}
      />
    </View>
  );
}

function Viewfinder({ onPhoto }: { onPhoto: (uri: string) => void }) {
  const { t } = useTranslation();
  const camera = useRef<CameraView>(null);
  const [permission, askPermission, readPermission] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [broken, setBroken] = useState(false);
  // They may have just allowed it in Android settings.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        void readPermission();
      }
    });
    return () => subscription.remove();
  }, [readPermission]);
  const shoot = useMutation({
    mutationFn: async () => {
      const photo = await camera.current?.takePictureAsync({ pictureRef: true });
      if (!photo) {
        throw new Error("The camera gave no photo");
      }
      const side = photo.width > photo.height ? { width: LONGEST_SIDE } : { height: LONGEST_SIDE };
      const small = await ImageManipulator.manipulate(photo).resize(side).renderAsync();
      const { uri } = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
      return uri;
    },
    onSuccess: onPhoto,
  });
  if (!permission) {
    return <View className="flex-1" />;
  }
  if (!permission.granted) {
    return <AllowCamera canAsk={permission.canAskAgain} onAsk={() => void askPermission()} />;
  }
  return (
    <>
      <CameraView
        ref={camera}
        style={{ flex: 1 }}
        onCameraReady={() => setReady(true)}
        onMountError={() => setBroken(true)}
        accessibilityLabel={t("todos.camera")}
      />
      <View className="absolute inset-x-0 bottom-0 items-center gap-3 pb-6">
        {broken || shoot.isError ? (
          <View className="rounded-full bg-card px-4 py-2">
            <ErrorText>{t(broken ? "todos.cameraBroken" : "todos.photoFailed")}</ErrorText>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("todos.takePhoto")}
          accessibilityState={{ disabled: !ready || shoot.isPending, busy: shoot.isPending }}
          disabled={!ready || shoot.isPending}
          onPress={() => shoot.mutate()}
          className={`h-20 w-20 items-center justify-center rounded-full border-4 border-white active:opacity-70 ${ready && !shoot.isPending ? "" : "opacity-50"}`}
        >
          <View className="h-[60px] w-[60px] rounded-full bg-white" />
        </Pressable>
      </View>
    </>
  );
}

function Finished({ todo, earned }: { todo: Todo; earned: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  const coin = COINS[todo.currency];
  return (
    <ScenePage
      header={
        <View className="flex-row self-center items-center gap-2 rounded-full border border-good bg-good-soft px-4 py-2">
          <Icon name="badge-check" size={16} color="good" />
          <Text className={`text-good ${TYPE.label}`}>{t("todos.accepted")}</Text>
        </View>
      }
      footer={<Button title={t("common.done")} onPress={() => router.dismissTo("/tasks")} />}
    >
      <View className="items-center gap-3">
        <View className={`h-24 w-24 items-center justify-center rounded-[28px] ${coin.soft}`}>
          <Icon name={coin.icon} size={44} color={coin.color} />
        </View>
        <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headlineLarge}`}>
          {earned > 0 ? `+${earned} ${t(`coins.${todo.currency}`)}` : t("todos.done")}
        </Text>
        <Text className={`max-w-[290px] text-center text-scene-soft ${TYPE.body}`}>
          {earned > 0 ? todo.title : t("todos.paidNothing", { title: todo.title })}
        </Text>
      </View>
    </ScenePage>
  );
}

function Prove({ todo, today }: { todo: Todo; today: string }) {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const [photo, setPhoto] = usePhoto();
  const language = useLanguage();
  const check = useCheckPhoto(todo.id);
  const remove = useDeleteTodo();
  const retake = () => {
    check.reset();
    setPhoto(undefined);
  };
  const confirmDelete = () =>
    Alert.alert(t("todos.deleteTitle"), todo.title, [
      { text: t("todos.keep"), style: "cancel" },
      {
        text: t("todos.delete"),
        style: "destructive",
        onPress: () => remove.mutate(todo.id, { onSuccess: goBack }),
      },
    ]);

  if (check.data?.done) {
    return <Finished todo={todo} earned={check.data.earned} />;
  }
  const late = todo.due < today;
  const due = dueText(todo.due, today, t, language);
  const refusal = check.data?.reason;
  const problem = check.error ?? remove.error;
  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between px-4 py-3">
        <RoundButton icon="arrow-left" label={t("common.back")} onPress={goBack} />
        <Text accessibilityRole="header" className={`text-ink ${TYPE.title}`}>
          {t("todos.prove")}
        </Text>
        <RoundButton icon="trash-2" label={t("todos.deleteLabel")} onPress={confirmDelete} />
      </View>
      <View className="gap-1 px-5 pb-4">
        <View className="flex-row items-start justify-between gap-2">
          <Text className={`flex-1 text-ink ${TYPE.headline}`}>{todo.title}</Text>
          <CoinPill currency={todo.currency} points={todo.reward} capped />
        </View>
        <Text className={`text-ink ${TYPE.body}`}>{todo.proof}</Text>
        <Text className={`${late ? "text-strength" : "text-ink-soft"} ${TYPE.note}`}>
          {late ? t("todos.late", { due }) : due}
        </Text>
      </View>
      <View className="mx-4 flex-1 overflow-hidden rounded-[24px] bg-night">
        {photo ? (
          <Image
            source={photo}
            cachePolicy="none"
            contentFit="cover"
            style={{ flex: 1 }}
            accessibilityLabel={t("todos.yourPhoto")}
          />
        ) : (
          <Viewfinder onPhoto={setPhoto} />
        )}
      </View>
      <View className="gap-3 px-5 pb-4 pt-4">
        {refusal ? (
          <View
            accessibilityLiveRegion="polite"
            className="flex-row items-center gap-3 rounded-2xl bg-strength-soft p-3"
          >
            <Icon name="circle-question-mark" color="strength" />
            <Text className={`flex-1 text-ink ${TYPE.note}`}>{refusal}</Text>
          </View>
        ) : null}
        {problem ? <ErrorText>{messageOf(problem, t)}</ErrorText> : null}
        {photo ? (
          <>
            {refusal ? null : (
              <Button
                title={t(check.isPending ? "todos.checking" : "todos.check")}
                icon="sparkles"
                busy={check.isPending}
                onPress={() => check.mutate(photo)}
              />
            )}
            <Button
              title={t(refusal ? "common.tryAgain" : "todos.retake")}
              kind={refusal ? "primary" : "quiet"}
              icon="camera"
              disabled={check.isPending}
              onPress={retake}
            />
          </>
        ) : (
          <Text className={`text-center text-ink-soft ${TYPE.note}`}>{t("todos.photoPrivate")}</Text>
        )}
      </View>
    </SafeArea>
  );
}

export default function ProveTodoScreen() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const todos = useTodos();
  return (
    <View className="flex-1 bg-canvas">
      <QueryGate query={todos}>
        {(data) => {
          const todo = data.todos.find((item) => item.id === id);
          return todo ? (
            <Prove todo={todo} today={data.today} />
          ) : (
            <View className="flex-1 items-center justify-center gap-4 px-6">
              <Text className={`text-center text-ink ${TYPE.body}`}>{t("errors.todoGone")}</Text>
              <Button title={t("common.back")} kind="secondary" onPress={goBack} />
            </View>
          );
        }}
      </QueryGate>
    </View>
  );
}
