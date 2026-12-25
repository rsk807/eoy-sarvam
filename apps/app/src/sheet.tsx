import type { ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";
import Animated, { Easing, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ENTER = SlideInDown.duration(240).easing(Easing.bezier(0.2, 0, 0, 1));

export function Sheet({
  scrim,
  onClose,
  children,
}: {
  /** The background class that dims the screen behind the sheet. */
  scrim: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className={`flex-1 justify-end ${scrim}`}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          className="flex-1"
          onPress={onClose}
        />
        <Animated.View entering={ENTER}>
          <View
            accessibilityViewIsModal
            className="gap-4 rounded-t-[24px] border-t border-line bg-card px-5 pt-3"
            style={{ paddingBottom: 24 + bottom }}
          >
            <View className="h-1 w-10 self-center rounded-full bg-line-deep" />
            {children}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
