import { useTranslation } from "react-i18next";
import { ActivityIndicator, Linking, Pressable, TextInput, View } from "react-native";

import { useDictation } from "@/dictation";
import { Button, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";

/** The longest text the server takes. */
const MAX_LENGTH = 500;

function RoundAction({
  icon,
  label,
  busy = false,
  light = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  busy?: boolean;
  light?: boolean;
  onPress: () => void;
}) {
  const color = light ? "ink" : "on-ink";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      hitSlop={4}
      onPress={onPress}
      className={`h-11 w-11 items-center justify-center rounded-full active:opacity-80 ${light ? "bg-sand" : "bg-ink"}`}
    >
      {busy ? (
        <ActivityIndicator colorClassName={light ? "accent-ink" : "accent-on-ink"} />
      ) : (
        <Icon name={icon} color={color} />
      )}
    </Pressable>
  );
}

/**
 * Typed or spoken words for the AI. Speech is sent on as soon as it ends, and typing with the arrow.
 * Without onSend it only fills the box, and the screen sends the words itself.
 */
export function Composer({
  text,
  placeholder,
  label = placeholder,
  box = "bg-canvas",
  busy,
  onText,
  onSend,
}: {
  text: string;
  placeholder: string;
  /** Read aloud instead of the placeholder when that is only an example. */
  label?: string;
  /** The background class. */
  box?: string;
  busy: boolean;
  onText: (text: string) => void;
  onSend?: (words: string) => void;
}) {
  const { t } = useTranslation();
  const { state, problem, micDenied, start, stop } = useDictation({
    onText: (spoken) => onText(spoken.slice(0, MAX_LENGTH)),
    onDone: (spoken) => onSend?.(spoken.slice(0, MAX_LENGTH)),
  });
  const speaking = state !== "idle";
  const words = text.trim();
  return (
    <View className="gap-2">
      <View
        className={`flex-row items-end gap-2 rounded-[24px] border-2 p-1.5 pl-4 ${box} ${speaking ? "border-mind" : "border-line"}`}
      >
        <TextInput
          value={text}
          onChangeText={onText}
          editable={!speaking && !busy}
          multiline
          maxLength={MAX_LENGTH}
          placeholder={speaking ? t("todos.listening") : placeholder}
          placeholderTextColorClassName="accent-ink-soft"
          accessibilityLabel={label}
          className="max-h-32 min-h-11 flex-1 py-2.5 font-body text-[15px] leading-[22px] text-ink"
        />
        {speaking || words === "" || !onSend ? null : (
          <RoundAction icon="arrow-up" label={t("todos.send")} busy={busy} onPress={() => onSend(words)} />
        )}
        {busy && words !== "" && !speaking ? null : (
          <RoundAction
            icon={state === "listening" ? "square" : "mic"}
            label={t(state === "listening" ? "todos.stopTalking" : "todos.speak")}
            busy={state === "finishing" || busy}
            light={!speaking && words !== ""}
            onPress={() => {
              if (state === "listening") {
                stop();
              } else {
                void start(words);
              }
            }}
          />
        )}
      </View>
      {problem ? <ErrorText>{t(`dictation.${problem}`)}</ErrorText> : null}
      {micDenied ? (
        <Button
          title={t("common.openSettings")}
          kind="secondary"
          onPress={() => void Linking.openSettings()}
        />
      ) : null}
    </View>
  );
}
