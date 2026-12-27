import { useMutation } from "@tanstack/react-query";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Directory, File, Paths } from "expo-file-system";
import { Image } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppState, Linking, Pressable, Text, View } from "react-native";

import { TYPE } from "@/design";
import { messageOf } from "@/me";
import { Button, ErrorText, Icon } from "@/ui";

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
export const usePhoto = () => {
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

export function Viewfinder({ onPhoto }: { onPhoto: (uri: string) => void }) {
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

export function AcceptedPill({ title }: { title?: string }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row self-center items-center gap-2 rounded-full border border-good bg-good-soft px-4 py-2">
      <Icon name="badge-check" size={16} color="good" />
      <Text className={`text-good ${TYPE.label}`}>{title ?? t("todos.accepted")}</Text>
    </View>
  );
}

/** Why the AI refused something. */
export function Refusal({ children }: { children: string }) {
  return (
    <View
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-3 rounded-2xl bg-strength-soft p-3"
    >
      <Icon name="circle-question-mark" color="strength" />
      <Text className={`flex-1 text-ink ${TYPE.note}`}>{children}</Text>
    </View>
  );
}

type Check = {
  /** The reason says why a photo was refused. */
  data: { done: boolean; reason?: string } | undefined;
  error: Error | null;
  isPending: boolean;
  mutate: (uri: string) => void;
  reset: () => void;
};

/** The camera, and below it the buttons that send the photo to the AI. Fills the rest of the screen. */
export function PhotoCheck({ check, problem = null }: { check: Check; problem?: Error | null }) {
  const { t } = useTranslation();
  const [photo, setPhoto] = usePhoto();
  const retake = () => {
    check.reset();
    setPhoto(undefined);
  };
  const refusal = check.data?.reason;
  const error = check.error ?? problem;
  return (
    <>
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
        {refusal ? <Refusal>{refusal}</Refusal> : null}
        {error ? <ErrorText>{messageOf(error, t)}</ErrorText> : null}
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
    </>
  );
}
