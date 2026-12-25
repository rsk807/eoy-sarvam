import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { TYPE } from "@/design";
import { Icon } from "@/ui";

type Board = "habits" | "todos";

/** Switches between the two boards of the Tasks tab. */
export function BoardHeader({
  board,
  labels,
  addLabel,
  children,
}: {
  board: Board;
  labels: Record<Board, string>;
  addLabel: string;
  children?: ReactNode;
}) {
  const router = useRouter();
  return (
    <View className="flex-row items-center justify-between gap-1">
      <View
        accessibilityRole="tablist"
        className="flex-row gap-1 rounded-full border border-line bg-sand p-1"
      >
        {(["habits", "todos"] as const).map((id) => (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: id === board }}
            hitSlop={{ top: 12, bottom: 12 }}
            onPress={() => router.setParams({ board: id })}
            className={`rounded-full px-2 py-1 ${id === board ? "bg-ink" : ""}`}
          >
            <Text className={`${TYPE.label} ${id === board ? "text-white" : "text-ink-soft"}`}>
              {labels[id]}
            </Text>
          </Pressable>
        ))}
      </View>
      <View className="flex-row items-center gap-1">
        {children}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New to-do"
          hitSlop={8}
          onPress={() => router.navigate("/todos/new")}
          className="h-8 flex-row items-center gap-1 rounded-full bg-ink px-3 active:opacity-80"
        >
          <Icon name="plus" size={15} color="#FFFFFF" />
          <Text className={`text-white ${TYPE.label}`}>{addLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}
