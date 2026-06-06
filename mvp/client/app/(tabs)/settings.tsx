import { useState } from "react";
import { View, Text, TextInput, ScrollView, StyleSheet, Pressable, Alert } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../../src/contexts/ThemeContext";
import { useAuth } from "../../src/contexts/AuthContext";

export default function SettingsPage() {
  const { theme, isDark, toggleTheme } = useTheme();
  const { nickname, abilityScore, login, logout, clearAbilityScore } = useAuth();
  const [editName, setEditName] = useState(nickname || "");

  const handleSaveName = async () => {
    if (editName.trim()) {
      await login(editName.trim());
      Alert.alert("已保存", "昵称已更新");
    }
  };

  const handleLogout = () => {
    Alert.alert("退出登录", "确定要退出吗？", [
      { text: "取消", style: "cancel" },
      {
        text: "退出",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/login");
        },
      },
    ]);
  };

  const handleReTest = () => {
    Alert.alert("重新评定能力", "将清除当前能力值并重新测试，确定继续？", [
      { text: "取消", style: "cancel" },
      {
        text: "确定",
        onPress: async () => {
          await clearAbilityScore();
          router.replace("/placement");
        },
      },
    ]);
  };

  const handleChallenge = () => {
    Alert.alert("挑战更高难度", "将从当前级别之上开始测试，失败不降低原能力值。", [
      { text: "取消", style: "cancel" },
      {
        text: "开始挑战",
        onPress: () => {
          router.replace("/placement");
        },
      },
    ]);
  };

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    scroll: { padding: theme.spacing.xl },
    pageTitle: {
      fontSize: theme.typography.heading1.fontSize,
      fontWeight: "700",
      color: theme.colors.text,
      marginBottom: theme.spacing.xl,
    },
    section: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.xl,
      padding: theme.spacing.xl,
      marginBottom: theme.spacing.xl,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    sectionTitle: {
      fontSize: theme.typography.heading3.fontSize,
      fontWeight: "600",
      color: theme.colors.text,
      marginBottom: theme.spacing.lg,
    },
    inputRow: {
      flexDirection: "row",
      gap: theme.spacing.md,
      alignItems: "center",
    },
    input: {
      flex: 1,
      height: 44,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.borderRadius.md,
      paddingHorizontal: theme.spacing.md,
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.text,
      backgroundColor: theme.colors.background,
    },
    saveBtn: {
      height: 44,
      paddingHorizontal: theme.spacing.xl,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    saveBtnText: {
      fontSize: theme.typography.caption.fontSize,
      fontWeight: "600",
      color: "#FFFFFF",
    },
    abilityCard: {
      backgroundColor: theme.colors.primaryLight,
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.lg,
      alignItems: "center",
      marginBottom: theme.spacing.lg,
    },
    abilityScore: {
      fontSize: 36,
      fontWeight: "700",
      color: theme.colors.primary,
    },
    abilityLabel: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.primary,
      marginTop: 2,
    },
    abilityMeta: {
      flexDirection: "row",
      gap: theme.spacing.xl,
      marginTop: theme.spacing.sm,
    },
    abilityMetaText: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.textSecondary,
    },
    actionBtn: {
      height: 44,
      borderRadius: theme.borderRadius.md,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: theme.spacing.sm,
    },
    actionBtnPrimary: {
      backgroundColor: theme.colors.primary,
    },
    actionBtnOutline: {
      backgroundColor: "transparent",
      borderWidth: 1,
      borderColor: theme.colors.primary,
    },
    actionTextPrimary: {
      fontSize: theme.typography.caption.fontSize,
      fontWeight: "600",
      color: "#FFFFFF",
    },
    actionTextOutline: {
      fontSize: theme.typography.caption.fontSize,
      fontWeight: "600",
      color: theme.colors.primary,
    },
    row: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: theme.spacing.md,
    },
    rowLabel: {
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.text,
    },
    rowValue: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.textSecondary,
    },
    toggleBtn: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.borderRadius.md,
      backgroundColor: theme.colors.primaryLight,
    },
    toggleBtnText: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.primary,
      fontWeight: "600",
    },
    logoutBtn: {
      height: 48,
      backgroundColor: theme.colors.error,
      borderRadius: theme.borderRadius.lg,
      alignItems: "center",
      justifyContent: "center",
      marginTop: theme.spacing.lg,
    },
    logoutText: {
      fontSize: theme.typography.bodyBold.fontSize,
      fontWeight: "600",
      color: "#FFFFFF",
    },
    about: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.textMuted,
      textAlign: "center",
      marginTop: theme.spacing.xxxl,
    },
  });

  return (
    <View style={s.container}>
      <ScrollView style={s.scroll} contentContainerStyle={{ maxWidth: 600, alignSelf: "center", width: "100%" }}>
        <Text style={s.pageTitle}>设置</Text>

        <View style={s.section}>
          <Text style={s.sectionTitle}>个人信息</Text>
          <View style={s.inputRow}>
            <TextInput
              style={s.input}
              value={editName}
              onChangeText={setEditName}
              placeholder="输入昵称"
              placeholderTextColor={theme.colors.textMuted}
              maxLength={20}
            />
            <Pressable style={s.saveBtn} onPress={handleSaveName}>
              <Text style={s.saveBtnText}>保存</Text>
            </Pressable>
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>能力评级</Text>
          {abilityScore && abilityScore.overall > 0 ? (
            <>
              <View style={s.abilityCard}>
                <Text style={s.abilityScore}>{abilityScore.overall}</Text>
                <Text style={s.abilityLabel}>综合能力值 · ≈ {abilityScore.cefrLevel}</Text>
                <View style={s.abilityMeta}>
                  <Text style={s.abilityMetaText}>语法 {abilityScore.grammar}</Text>
                  <Text style={s.abilityMetaText}>词汇 {abilityScore.vocabulary}</Text>
                  <Text style={s.abilityMetaText}>发音 {abilityScore.pronunciation}</Text>
                  <Text style={s.abilityMetaText}>流利度 {abilityScore.fluency}</Text>
                </View>
              </View>
              <Pressable style={[s.actionBtn, s.actionBtnOutline]} onPress={handleChallenge}>
                <Text style={s.actionTextOutline}>挑战更高难度</Text>
              </Pressable>
              <Pressable style={[s.actionBtn, s.actionBtnPrimary]} onPress={handleReTest}>
                <Text style={s.actionTextPrimary}>重新评定能力</Text>
              </Pressable>
            </>
          ) : (
            <Pressable style={[s.actionBtn, s.actionBtnPrimary]} onPress={() => router.replace("/placement")}>
              <Text style={s.actionTextPrimary}>开始能力测评</Text>
            </Pressable>
          )}
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>外观</Text>
          <View style={s.row}>
            <Text style={s.rowLabel}>深色模式</Text>
            <Pressable style={s.toggleBtn} onPress={toggleTheme}>
              <Text style={s.toggleBtnText}>
                {isDark ? "🌙 深色" : "☀️ 浅色"}
              </Text>
            </Pressable>
          </View>
        </View>

        <Pressable style={s.logoutBtn} onPress={handleLogout}>
          <Text style={s.logoutText}>退出登录</Text>
        </Pressable>

        <Text style={s.about}>AI English Tutor v0.1.0{"\n"}基于 Expo + React Native Web</Text>
      </ScrollView>
    </View>
  );
}
