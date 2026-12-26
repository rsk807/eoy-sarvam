import { Tabs } from "expo-router";

import { useColor } from "@/colors";
import { TabBar } from "@/tab-bar";

export default function TabsLayout() {
  const canvas = useColor("canvas");
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: canvas } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="tasks" />
      <Tabs.Screen name="ranks" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
