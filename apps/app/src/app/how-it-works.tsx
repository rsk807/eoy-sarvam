import { useGoBack } from "@/design";
import { HowItWorks } from "@/how-it-works";

/** For seeing it again, from Profile. */
export default function HowItWorksScreen() {
  return <HowItWorks replay onDone={useGoBack()} />;
}
