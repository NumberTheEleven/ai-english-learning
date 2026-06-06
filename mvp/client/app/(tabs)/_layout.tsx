import { Tabs } from "expo-router";
import { useTheme } from "../../src/contexts/ThemeContext";

export default function TabLayout() {
  const { theme } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textSecondary,
        tabBarStyle: { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "首页",
          tabBarLabel: "首页",
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          title: "学习进度",
          tabBarLabel: "进度",
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "设置",
          tabBarLabel: "设置",
        }}
      />
    </Tabs>
  );
}
