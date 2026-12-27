import { Image } from "expo-image";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { genreText } from "@/genres";
import { coverSource } from "@/reading";

type Book = { id: number; title: string; author: string; genre: string };

/** Cloth colours, dark enough for white text in both themes. */
const CLOTHS = ["#2F4B43", "#5E2F38", "#2C4163", "#5C4527", "#46395F"];

function PlainCover({ id, title, author, genre, small }: Book & { small: boolean }) {
  const { t } = useTranslation();
  return (
    <View
      className={`h-full justify-between ${small ? "p-2" : "p-3.5"}`}
      style={{ backgroundColor: CLOTHS[id % CLOTHS.length] }}
    >
      {small ? null : (
        <Text
          numberOfLines={1}
          className="font-code-soft text-[10px] uppercase leading-4 tracking-[1px] text-white/70"
        >
          {genreText(genre, t)}
        </Text>
      )}
      <View className="gap-1">
        <Text
          numberOfLines={4}
          className={`font-reader text-white ${small ? "text-[13px] leading-4" : "text-[16px] leading-5"}`}
        >
          {title}
        </Text>
        {small ? null : (
          <Text numberOfLines={1} className="font-body text-[11px] leading-4 text-white/70">
            {author}
          </Text>
        )}
      </View>
      <View className="h-0.5 w-6 rounded-full bg-white/50" />
    </View>
  );
}

/** Fills the box around it, which should be 2:3. Books without artwork get a plain cover. */
export function BookCover({ small = false, ...book }: Book & { small?: boolean }) {
  const [missing, setMissing] = useState<number>();
  return missing === book.id ? (
    <PlainCover {...book} small={small} />
  ) : (
    <Image
      source={coverSource(book.id)}
      recyclingKey={String(book.id)}
      cachePolicy="memory-disk"
      contentFit="cover"
      transition={100}
      onError={() => setMissing(book.id)}
      style={{ width: "100%", height: "100%" }}
      accessible={false}
    />
  );
}
