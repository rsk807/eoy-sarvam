import { Tabs } from "expo-router";

import { Icon } from "@/ui";
import type { IconName } from "@/ui";

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ focused }: { focused: boolean }) => (
    <Icon name={icon} color={focused ? "#111318" : "#5A6070"} size={24} />
  ),
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "#F7F6F2" },
        tabBarActiveTintColor: "#111318",
        tabBarInactiveTintColor: "#5A6070",
        tabBarLabelStyle: { fontFamily: "DMSans_600SemiBold", fontSize: 12 },
        tabBarStyle: { backgroundColor: "#FFFFFF", borderTopColor: "#E5E2DA" },
      }}
    >
      <Tabs.Screen name="index" options={tab("Home", "home")} />
      <Tabs.Screen name="tasks" options={tab("Tasks", "task-alt")} />
      <Tabs.Screen name="profile" options={tab("Profile", "person")} />
    </Tabs>
  );
}
