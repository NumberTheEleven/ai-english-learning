import { Stack, Redirect, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View, ActivityIndicator } from "react-native";
import { ThemeProvider } from "../src/contexts/ThemeContext";
import { AuthProvider, useAuth } from "../src/contexts/AuthContext";

function RootNavigator() {
  const { isLoggedIn, isLoading, hasAbilityScore } = useAuth();
  const segments = useSegments();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  const isInPlacement = segments[0] === "placement";
  const isInPlacementResult = segments[0] === "placement-result";
  const isInLogin = segments[0] === "login";

  // Not logged in → login page
  if (!isLoggedIn && !isInLogin) {
    return <Redirect href="/login" />;
  }

  // Logged in, no ability score → placement test
  if (isLoggedIn && !hasAbilityScore && !isInPlacement && !isInPlacementResult) {
    return <Redirect href="/placement" />;
  }

  // Logged in, has ability score, on login or placement → go to home
  if (isLoggedIn && hasAbilityScore && (isInLogin || isInPlacement)) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" options={{ title: "登录" }} />
      <Stack.Screen name="(tabs)" options={{ title: "首页" }} />
      <Stack.Screen name="chat" options={{ title: "对话" }} />
      <Stack.Screen name="report" options={{ title: "报告" }} />
      <Stack.Screen name="placement" options={{ title: "能力测评" }} />
      <Stack.Screen name="placement-result" options={{ title: "测评结果" }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <StatusBar style="auto" />
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}
