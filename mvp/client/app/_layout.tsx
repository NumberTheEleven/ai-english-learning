import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider } from "../src/contexts/ThemeContext";
import { AuthProvider } from "../src/contexts/AuthContext";

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="login" options={{ title: "登录" }} />
          <Stack.Screen name="(tabs)" options={{ title: "首页" }} />
          <Stack.Screen name="chat" options={{ title: "对话" }} />
          <Stack.Screen name="report" options={{ title: "报告" }} />
        </Stack>
      </AuthProvider>
    </ThemeProvider>
  );
}
