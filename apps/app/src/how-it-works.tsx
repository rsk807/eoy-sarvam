import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { HomeTour } from "@/home-tour";
import { Practice } from "@/practice";
import { Button, SafeArea } from "@/ui";

/** First a practice round, and then a walk over Home. */
export function HowItWorks({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [practiced, setPracticed] = useState(false);
  return (
    <View className="flex-1">
      {practiced ? <HomeTour onDone={onDone} /> : <Practice onDone={() => setPracticed(true)} />}
      <SafeArea edges={["top"]} pointerEvents="box-none" className="absolute right-3 top-1 z-20">
        {/* On Home it covers the streak, so there it needs a background. */}
        <Button title={t("common.skip")} kind={practiced ? "secondary" : "quiet"} onPress={onDone} />
      </SafeArea>
    </View>
  );
}
