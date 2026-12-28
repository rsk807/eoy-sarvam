import { Text, View } from "react-native";
import { create } from "zustand";

import { MovingCat } from "@/cat";
import type { Pose } from "@/cat";
import { TYPE } from "@/design";
import { MotionView } from "@/motion";
import { Sheet } from "@/sheet";
import { climb } from "@/shelf";
import { Button } from "@/ui";

const CAT = 176;
/** How much of the cat shows above the sheet. */
const PEEK = 132;
const HOLD_ON: Pose = { arm: "stop", smile: false, tilt: -4 };

type Question = {
  title: string;
  text: string;
  /** The big button. It only closes the question, unless it has something to do. */
  stay: string;
  onStay?: () => void;
  /** The quiet red button, for what the question is about. */
  go: string;
  onGo: () => void | Promise<void>;
  /** What the cat does meanwhile. It holds up a paw by default. */
  pose?: Pose;
};

const useQuestion = create<{ question: Question | undefined }>(() => ({ question: undefined }));

/** Our own Alert.alert. The answer comes back through onGo, and closing the sheet changes nothing. */
export const ask = (question: Question) => {
  useQuestion.setState({ question });
};

/** Closes first, so that an answer can ask the next question. */
const answer = (then?: Question["onGo"]) => {
  useQuestion.setState({ question: undefined });
  void then?.();
};

function AskingCat({ pose }: { pose: Pose }) {
  return (
    <View
      pointerEvents="none"
      className="absolute inset-x-0 items-center overflow-hidden"
      style={{ top: -PEEK, height: PEEK + 1 }}
    >
      <MotionView entering={climb(PEEK)}>
        <MovingCat moving width={CAT} {...pose} />
      </MotionView>
    </View>
  );
}

/** Shows what ask() was called with. It is in the app once, above every screen. */
export function Ask() {
  const question = useQuestion((state) => state.question);
  if (!question) {
    return null;
  }
  const { title, text, stay, onStay, go, onGo, pose = HOLD_ON } = question;
  return (
    // The next question slides in anew, so a double tap on this one cannot answer it.
    <Sheet key={title} swipeToClose peek={<AskingCat pose={pose} />} onClose={() => answer()}>
      <View className="gap-2 pb-2">
        <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headline}`}>
          {title}
        </Text>
        <Text className={`text-center text-ink-soft ${TYPE.body}`}>{text}</Text>
      </View>
      <View className="gap-1">
        <Button title={stay} onPress={() => answer(onStay)} />
        <Button kind="danger" title={go} onPress={() => answer(onGo)} />
      </View>
    </Sheet>
  );
}
