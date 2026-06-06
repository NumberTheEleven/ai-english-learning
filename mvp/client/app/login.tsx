import { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { useAuth } from "../src/contexts/AuthContext";
import { useTheme } from "../src/contexts/ThemeContext";

export default function LoginPage() {
  const [inputName, setInputName] = useState("");
  const { login, isLoggedIn } = useAuth();
  const { theme } = useTheme();

  if (isLoggedIn) {
    router.replace("/(tabs)");
    return null;
  }

  const handleLogin = async () => {
    if (!inputName.trim()) return;
    await login(inputName.trim());
    router.replace("/(tabs)");
  };

  const s = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing.xxxl,
    },
    card: {
      width: "100%",
      maxWidth: 400,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.xl,
      padding: theme.spacing.xxxl,
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.colors.border,
      ...(theme.shadow?.lg ? { boxShadow: theme.shadow.lg } : {}),
    },
    logo: { fontSize: 48, marginBottom: theme.spacing.lg },
    title: {
      fontSize: theme.typography.heading1.fontSize,
      fontWeight: "700",
      color: theme.colors.text,
      marginBottom: theme.spacing.sm,
    },
    subtitle: {
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.textSecondary,
      marginBottom: theme.spacing.xxxl,
      textAlign: "center",
    },
    input: {
      width: "100%",
      height: 48,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.borderRadius.lg,
      paddingHorizontal: theme.spacing.lg,
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.text,
      backgroundColor: theme.colors.background,
      marginBottom: theme.spacing.lg,
    },
    button: {
      width: "100%",
      height: 48,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.lg,
      alignItems: "center",
      justifyContent: "center",
      opacity: inputName.trim() ? 1 : 0.5,
    },
    buttonText: {
      fontSize: theme.typography.bodyBold.fontSize,
      fontWeight: "600",
      color: "#FFFFFF",
    },
  });

  return (
    <View style={s.container}>
      <View style={s.card}>
        <Text style={s.logo}>🎓</Text>
        <Text style={s.title}>AI 英语口语导师</Text>
        <Text style={s.subtitle}>练习中带教学，沉浸式对话体验</Text>
        <TextInput
          style={s.input}
          placeholder="输入你的昵称"
          placeholderTextColor={theme.colors.textMuted}
          value={inputName}
          onChangeText={setInputName}
          onSubmitEditing={handleLogin}
          maxLength={20}
        />
        <Pressable style={s.button} onPress={handleLogin} disabled={!inputName.trim()}>
          <Text style={s.buttonText}>进入学习</Text>
        </Pressable>
      </View>
    </View>
  );
}
