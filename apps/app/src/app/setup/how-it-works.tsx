import { HowItWorks } from "@/how-it-works";
import { useSettings } from "@/settings";

/** The last step of the setup. */
export default function SetupHowItWorksScreen() {
  const finishOnboarding = useSettings((settings) => settings.finishOnboarding);
  return <HowItWorks onDone={finishOnboarding} />;
}
