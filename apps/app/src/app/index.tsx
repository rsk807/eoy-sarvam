import { Image } from "expo-image";
import { Text, View } from "react-native";

import pilotCat from "../../assets/pilot-cat.jpg";

export default function HomeScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-6 overflow-hidden bg-[#D4D7E1]">
      <Image
        source={pilotCat}
        accessible={false}
        // Under 250% of the screen width, the tilt leaves empty corners on tall phones.
        style={{
          position: "absolute",
          width: "250%",
          aspectRatio: 1,
          opacity: 0.22,
          transform: [{ rotate: "37deg" }],
        }}
      />
      <Text className="text-2xl font-bold text-[#1D1B4C]">Stop Procrastinating</Text>
      <Image
        source={pilotCat}
        style={{ width: 260, height: 260, borderRadius: 32 }}
        accessibilityLabel="A cat dressed as a pilot"
      />
      <Text className="text-lg font-bold text-[#FF5A3C]">Auto update works!</Text>
    </View>
  );
}
