import { Image } from "expo-image";
import { Text, View } from "react-native";

import { bookOf } from "@/mock/books";

import aliceCover from "../assets/book-cover-alice.jpg";
import meditationsCover from "../assets/book-cover-meditations.jpg";
import ozCover from "../assets/book-cover-oz.jpg";
import prideCover from "../assets/book-cover-pride.jpg";
import romeCover from "../assets/book-cover-rome.jpg";
import timeCover from "../assets/book-cover-time.jpg";

const COVERS: Record<string, number> = {
  "pride-1": prideCover,
  "oz-1": ozCover,
  "alice-1": aliceCover,
  "time-1": timeCover,
  "meditations-2": meditationsCover,
  rome: romeCover,
};

type Book = { id: string; title: string; author: string };

function PlainCover({ id, title, author, small }: Book & { small: boolean }) {
  return (
    <View className={`h-full justify-between bg-ink ${small ? "p-2" : "p-3.5"}`}>
      {small ? null : (
        <Text className="font-code-soft text-[10px] uppercase leading-4 tracking-[1px] text-white/70">
          {bookOf(id).genre}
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
      <View className="h-0.5 w-6 rounded-full bg-mind" />
    </View>
  );
}

/** Fills the box around it, which should be 2:3 like the artwork. Books without artwork get a plain cover. */
export function BookCover({ small = false, ...book }: Book & { small?: boolean }) {
  const cover = COVERS[book.id];
  return cover === undefined ? (
    <PlainCover {...book} small={small} />
  ) : (
    <Image source={cover} contentFit="cover" style={{ width: "100%", height: "100%" }} accessible={false} />
  );
}
