import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/ui";
import type { IconName } from "@/ui";

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ focused }: { focused: boolean }) => (
    <Icon name={icon} color={focused ? "#111318" : "#5A6070"} size={22} />
  ),
});

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "#F7F6F2" },
        tabBarActiveTintColor: "#111318",
        tabBarInactiveTintColor: "#5A6070",
        tabBarLabelStyle: { fontFamily: "DMSans_600SemiBold", fontSize: 11, lineHeight: 14 },
        tabBarStyle: {
          height: 62 + bottom,
          paddingTop: 6,
          paddingBottom: 6 + bottom,
          backgroundColor: "#FFFFFF",
          borderTopColor: "#E5E2DA",
        },
      }}
    >
      <Tabs.Screen name="index" options={tab("Home", "house")} />
      <Tabs.Screen name="tasks" options={tab("Tasks", "list-checks")} />
      <Tabs.Screen name="profile" options={tab("Profile", "user")} />
    </Tabs>
  );
}
