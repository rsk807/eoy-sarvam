import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, useAnimatedStyle } from "react-native-reanimated";
import { useUniwind } from "uniwind";

import { useGrow } from "@/motion";
import { SafeArea } from "@/ui";

import morning from "../assets/alpine-morning.jpg";
import twilight from "../assets/alpine-twilight.jpg";

const FILL = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;
/** Part of the screen height, from the hills up to the top of the climb. */
const HILLS = 0.52;
const CLIMB = 0.34;
const ORB = 28;

/** The sun by day and the moon by night. */
function Orb({ dark, height }: { dark: boolean; height: number }) {
  const climbed = useGrow(height, { duration: 1400 });
  const screen = useWindowDimensions().height;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: climbed.get() * screen * -CLIMB }],
  }));
  return (
    <Animated.View
      entering={FadeIn.duration(400)}
      style={[
        {
          position: "absolute",
          right: 16,
          top: screen * HILLS,
          width: ORB,
          height: ORB,
          borderRadius: ORB / 2,
          overflow: "hidden",
          backgroundColor: dark ? "#AAB6CF" : "#FFF6DF",
        },
        style,
      ]}
    >
      {dark ? (
        <View
          style={{
            width: ORB,
            height: ORB,
            marginLeft: -8,
            borderRadius: ORB / 2,
            backgroundColor: "#DFE6F5",
          }}
        />
      ) : null}
    </Animated.View>
  );
}

/** The mountains behind a screen, in the morning in the light theme and at night in the dark one. */
export function Scene({
  climbed,
}: {
  /** How far up the sun or moon is, from 0 to 1. Without it there is none. */
  climbed?: number | undefined;
}) {
  const dark = useUniwind().theme === "dark";
  return (
    <View pointerEvents="none" className="absolute inset-0 overflow-hidden bg-canvas">
      <Image source={dark ? twilight : morning} contentFit="cover" style={FILL} accessible={false} />
      {dark ? (
        <LinearGradient
          colors={["#0B0D1366", "#0B0D1326", "#0B0D13B3", "#0B0D13E6"]}
          locations={[0, 0.4, 0.75, 1]}
          style={FILL}
        />
      ) : null}
      {climbed === undefined ? null : <Orb dark={dark} height={climbed} />}
    </View>
  );
}

/** Behind a sheet, which dims it. The status bar icons are light because of that. */
export function SceneBackdrop({ children }: { children?: ReactNode }) {
  const focused = useIsFocused();
  return (
    <View className="absolute inset-0">
      {/* Another page can open on top of the sheet, and then this must not decide its icons. */}
      {focused ? <StatusBar style="light" /> : null}
      <Scene />
      {children}
    </View>
  );
}

/** Three sections spread over the height of the scene. Scrolls when they do not fit. */
export function ScenePage({
  climbed,
  header,
  children,
  footer,
}: {
  climbed?: number;
  header: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <View className="flex-1 bg-canvas">
      <Scene climbed={climbed} />
      <SafeArea className="flex-1">
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "space-between",
            gap: 24,
            paddingHorizontal: 20,
            paddingVertical: 24,
          }}
        >
          <View>{header}</View>
          <View>{children}</View>
          <View className="gap-2">{footer}</View>
        </ScrollView>
      </SafeArea>
    </View>
  );
}
