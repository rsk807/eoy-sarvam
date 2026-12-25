import type { ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";
import { KeyboardAvoidingView, useKeyboardState } from "react-native-keyboard-controller";
import Animated, { Easing, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ENTER = SlideInDown.duration(240).easing(Easing.bezier(0.2, 0, 0, 1));

type SheetProps = {
  /** The background class that dims the screen behind the sheet. */
  scrim: string;
  onClose: () => void;
  children: ReactNode;
};

/** For a route shown as a transparent modal, so that it can open other screens on top of itself. */
export function SheetScreen({ scrim, onClose, children }: SheetProps) {
  const { top, bottom } = useSafeAreaInsets();
  const keyboardOpen = useKeyboardState((state) => state.isVisible);
  return (
    <KeyboardAvoidingView
      behavior="padding"
      className={`flex-1 justify-end ${scrim}`}
      style={{ flex: 1, paddingTop: top + 12 }}
    >
      <Pressable accessibilityRole="button" accessibilityLabel="Close" className="flex-1" onPress={onClose} />
      <Animated.View entering={ENTER} style={{ maxHeight: "100%", flexShrink: 1 }}>
        <View
          accessibilityViewIsModal
          className="gap-4 rounded-t-[24px] border-t border-line bg-card px-5 pt-3"
          style={{
            maxHeight: "100%",
            flexShrink: 1,
            paddingBottom: keyboardOpen ? 16 : 24 + bottom,
          }}
        >
          <View className="h-1 w-10 self-center rounded-full bg-line-deep" />
          {children}
        </View>
      </Animated.View>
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
      <SheetScreen {...props} />
    </Modal>
  );
}
