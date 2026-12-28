import { useEffect } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, View, useWindowDimensions } from "react-native";
import { GestureDetector, GestureHandlerRootView, usePanGesture } from "react-native-gesture-handler";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { EASE } from "@/motion";

const ENTER = { duration: 240, easing: EASE };
/** How far, or how fast in points per second, a swipe has to go to close the sheet. */
const CLOSE_DISTANCE = 100;
const CLOSE_SPEED = 800;

type SheetProps = {
  /** Only for a sheet without a list, because the swipe would stop the list from scrolling. */
  swipeToClose?: boolean;
  /** Stands behind the top edge and moves with the sheet. */
  peek?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

/** For a route shown as a transparent modal, so that it can open other screens on top of itself. */
export function SheetScreen({ swipeToClose = false, peek, onClose, children }: SheetProps) {
  const { t } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const offset = useSharedValue(height);
  // Moves by its offset and not to a fixed place, so it still ends at the bottom if its height changes on the way.
  useEffect(() => {
    offset.set(withTiming(0, ENTER));
  }, [offset]);
  const swipe = usePanGesture({
    enabled: swipeToClose,
    activeOffsetY: 10,
    onUpdate: ({ translationY }) => {
      offset.set(Math.max(0, translationY));
    },
    onDeactivate: ({ canceled, translationY, velocityY }) => {
      const closes =
        !canceled && velocityY > -CLOSE_SPEED && (translationY > CLOSE_DISTANCE || velocityY > CLOSE_SPEED);
      if (closes) {
        offset.set(withTiming(height, { duration: 220 }, () => scheduleOnRN(onClose)));
      } else {
        offset.set(withTiming(0, { duration: 180 }));
      }
    },
  });
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }));
  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 justify-end bg-scrim" style={{ flex: 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("common.close")}
        className="flex-1"
        onPress={onClose}
      />
      <GestureDetector gesture={swipe}>
        <Animated.View style={moved}>
          {peek}
          <View
            accessibilityViewIsModal
            className="gap-4 rounded-t-[24px] border-t border-line bg-card px-5 pt-3"
            style={{ paddingBottom: 24 + bottom }}
          >
            <View className="h-1 w-10 self-center rounded-full bg-line-deep" />
            {children}
          </View>
        </Animated.View>
      </GestureDetector>
    </KeyboardAvoidingView>
  );
}

/** For a sheet that belongs to the screen it is opened from. */
export function Sheet(props: SheetProps) {
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={props.onClose}
    >
      {/* A modal is a window of its own, which does not hear the gestures of the app below it. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SheetScreen {...props} />
      </GestureHandlerRootView>
    </Modal>
  );
}
