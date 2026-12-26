import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";

import { RoundButton, TYPE } from "@/design";
import { ENGLISH, LANGUAGES, isLanguage } from "@/languages";
import type { Language } from "@/languages";
import { useSettings } from "@/settings";
import { Sheet } from "@/sheet";
import { Icon } from "@/ui";

const CHOICES = Object.keys(LANGUAGES).filter(isLanguage);

/** Picks one of our languages, each under its own name. */
export function LanguageSheet({
  title,
  note,
  englishNote = "",
  language,
  onChoose,
  onClose,
}: {
  title: string;
  note: string;
  /** Stands beside English, where the others have their English name. */
  englishNote?: string;
  language: Language;
  onChoose: (language: Language) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  return (
    <Sheet onClose={onClose}>
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1">
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            {title}
          </Text>
          <Text className={`text-ink-soft ${TYPE.note}`}>{note}</Text>
        </View>
        <RoundButton icon="x" label={t("common.close")} size={40} onPress={onClose} />
      </View>
      <ScrollView accessibilityRole="radiogroup" style={{ maxHeight: height * 0.55 }}>
        {CHOICES.map((choice) => {
          const { name, english } = LANGUAGES[choice];
          const selected = choice === language;
          return (
            <Pressable
              key={choice}
              accessibilityRole="radio"
              accessibilityLabel={choice === ENGLISH ? name : `${name}, ${english}`}
              accessibilityState={{ checked: selected }}
              onPress={() => onChoose(choice)}
              className={`min-h-[52px] flex-row items-center gap-3 rounded-2xl px-4 active:opacity-70 ${selected ? "bg-sand" : ""}`}
            >
              <Text className="font-title text-[16px] leading-7 text-ink">{name}</Text>
              <Text className={`flex-1 text-ink-soft ${TYPE.note}`}>
                {choice === ENGLISH ? englishNote : english}
              </Text>
              {selected ? <Icon name="check" size={20} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}

/** Picks what the whole app is shown in. It changes right away. */
export function AppLanguageSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { language, setLanguage } = useSettings();
  return (
    <LanguageSheet
      title={t("language.choose")}
      note={t("language.note")}
      language={language}
      onChoose={(next) => {
        setLanguage(next);
        onClose();
      }}
      onClose={onClose}
    />
  );
}
