import { useIsFocused } from "expo-router";
import { useEffect } from "react";
import { Text, View } from "react-native";
import {
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { Cat } from "@/cat";
import { EASE, MotionView } from "@/motion";
import { WORKING_MULTIPLIER } from "@/rewards";
import { Caret, WindowButtons } from "@/terminal";
import { Icon } from "@/ui";

// The colours belong to the drawing, so they are the same in both themes.
const FRAME = "#566079";
const BEZEL = "#11141D";
const SCREEN = "#151A29";
const METAL = "#B4BDCE";
const NOTCH = "#8F99B0";
const OUTPUT = "#343D55";
const SHADOW = "0 14px 26px -8px rgba(5, 7, 12, 0.6)";

/** What they type to start it. */
const AGENT = "claude";
const DOTS = Array.from({ length: 5 }, (_, index) => index);
const LINES = ["78%", "54%", "66%"] as const;

function Phone({ connected }: { connected: boolean }) {
  return (
    <View
      className="items-center justify-end overflow-hidden"
      style={{
        width: 74,
        height: 150,
        borderRadius: 19,
        borderWidth: 3,
        borderColor: FRAME,
        backgroundColor: SCREEN,
        boxShadow: SHADOW,
      }}
    >
      <View
        className="absolute"
        style={{ top: 6, width: 22, height: 6, borderRadius: 3, backgroundColor: BEZEL }}
      />
      {connected ? (
        <MotionView entering={FadeIn.duration(400)} className="flex-1 justify-center pt-3">
          <Text
            allowFontScaling={false}
            className="font-headline text-[25px] leading-[32px] text-night-accent"
          >
            {`${WORKING_MULTIPLIER}×`}
          </Text>
        </MotionView>
      ) : null}
      <Cat width={62} smile={connected} eyes={connected ? "happy" : "open"} arm={connected ? "wave" : "up"} />
    </View>
  );
}

function Laptop({ connected }: { connected: boolean }) {
  return (
    <View className="items-center" style={{ width: 168 }}>
      <View
        style={{
          width: 148,
          height: 100,
          padding: 4,
          paddingTop: 7,
          borderTopLeftRadius: 9,
          borderTopRightRadius: 9,
          borderWidth: 1.5,
          borderBottomWidth: 0,
          borderColor: FRAME,
          backgroundColor: BEZEL,
        }}
      >
        <View className="flex-1 gap-2 rounded-[3px] px-2 py-[7px]" style={{ backgroundColor: SCREEN }}>
          <WindowButtons size={4.5} />
          <View className="flex-row items-center gap-1">
            <Icon name="chevron-right" size={9} strokeWidth={4} color="night-good" />
            {connected ? (
              <Text
                allowFontScaling={false}
                className="font-code-soft text-[10px] leading-[13px] text-night-text"
              >
                {AGENT}
              </Text>
            ) : (
              <Caret height={10} />
            )}
          </View>
          {connected ? (
            <MotionView entering={FadeIn.duration(400).delay(300)} className="gap-[5px]">
              {LINES.map((width) => (
                <View key={width} style={{ width, height: 3, borderRadius: 2, backgroundColor: OUTPUT }} />
              ))}
            </MotionView>
          ) : null}
        </View>
      </View>
      <View
        className="items-center self-stretch"
        style={{
          height: 9,
          borderRadius: 2,
          borderBottomLeftRadius: 9,
          borderBottomRightRadius: 9,
          backgroundColor: METAL,
          boxShadow: SHADOW,
        }}
      >
        <View
          style={{
            width: 32,
            height: 3,
            borderBottomLeftRadius: 3,
            borderBottomRightRadius: 3,
            backgroundColor: NOTCH,
          }}
        />
      </View>
    </View>
  );
}

/** Travels from the phone to the laptop, and becomes a solid line once they are connected. */
function Signal({ connected }: { connected: boolean }) {
  const place = useSharedValue(-0.9);
  const focused = useIsFocused();

  useEffect(() => {
    if (connected) {
      place.set(withTiming(0, { duration: 500, easing: EASE }));
    } else {
      place.set(-0.9);
      if (focused) {
        place.set(withRepeat(withTiming(0.9, { duration: 1800, easing: EASE }), -1));
      }
    }
    return () => {
      cancelAnimation(place);
    };
  }, [place, connected, focused]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: `${place.get() * 100}%` }] }));
  return (
    <View className="h-1 flex-1 flex-row justify-between overflow-hidden rounded-full">
      {DOTS.map((dot) => (
        <View key={dot} className="h-1 w-1 rounded-full bg-scene-soft" />
      ))}
      <MotionView style={style} className="absolute inset-0 rounded-full bg-brand" />
    </View>
  );
}

/** Our cat on the phone, looking for a laptop. */
export function PairedDevices({ connected }: { connected: boolean }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="flex-row items-center gap-3"
    >
      <Phone connected={connected} />
      <Signal connected={connected} />
      <Laptop connected={connected} />
    </View>
  );
}
