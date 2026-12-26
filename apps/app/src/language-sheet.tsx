import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";

import { RoundButton, TYPE } from "@/design";
import { LANGUAGES, isLanguage } from "@/languages";
import type { Language } from "@/languages";
import { Sheet } from "@/sheet";
import { Icon } from "@/ui";

const CHOICES = Object.keys(LANGUAGES).filter(isLanguage);

/** Picks the language that books are read, heard and quizzed in. */
export function LanguageSheet({
  language,
  onChoose,
  onClose,
}: {
  language: Language;
  onChoose: (language: Language) => void;
  onClose: () => void;
}) {
  const { height } = useWindowDimensions();
  return (
    <Sheet scrim="bg-ink/45" onClose={onClose}>
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1">
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            Read in
          </Text>
          <Text className={`text-ink-soft ${TYPE.note}`}>Translated and read aloud by Sarvam</Text>
        </View>
        <RoundButton icon="x" label="Close" size={40} onPress={onClose} />
      </View>
      <ScrollView accessibilityRole="radiogroup" style={{ maxHeight: height * 0.55 }}>
        {CHOICES.map((choice) => {
          const { name, english } = LANGUAGES[choice];
          const selected = choice === language;
          return (
            <Pressable
              key={choice}
              accessibilityRole="radio"
              accessibilityLabel={english}
              accessibilityState={{ checked: selected }}
              onPress={() => onChoose(choice)}
              className={`min-h-[52px] flex-row items-center gap-3 rounded-2xl px-4 active:opacity-70 ${selected ? "bg-sand" : ""}`}
            >
              <Text className="font-title text-[16px] leading-7 text-ink">{name}</Text>
              <Text className={`flex-1 text-ink-soft ${TYPE.note}`}>
                {choice === "en-IN" ? "Original" : english}
              </Text>
              {selected ? <Icon name="check" size={20} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}
