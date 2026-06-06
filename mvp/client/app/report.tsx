import { View, Text, ScrollView, StyleSheet, Pressable } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "../src/contexts/ThemeContext";
import { CorrectionList } from "../src/components/correction/CorrectionList";
import { ErrorDistribution } from "../src/components/correction/ErrorDistribution";
import type { Correction } from "../src/types/api";

export default function ReportPage() {
  const { theme } = useTheme();
  const params = useLocalSearchParams<{ messages?: string }>();

  let corrections: Correction[] = [];
  try {
    const msgs = params.messages ? JSON.parse(params.messages) : [];
    corrections = msgs
      .filter((m: any) => m.corrections?.length > 0)
      .flatMap((m: any) => m.corrections);
  } catch {
    // no messages data
  }

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    scroll: { padding: theme.spacing.xl, paddingBottom: 100 },
    title: {
      fontSize: theme.typography.heading1.fontSize,
      fontWeight: "700",
      color: theme.colors.text,
      textAlign: "center",
      marginBottom: theme.spacing.sm,
    },
    subtitle: {
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.textSecondary,
      textAlign: "center",
      marginBottom: theme.spacing.xxxl,
    },
    section: { marginBottom: theme.spacing.xxxl },
    sectionTitle: {
      fontSize: theme.typography.heading2.fontSize,
      fontWeight: "600",
      color: theme.colors.text,
      marginBottom: theme.spacing.lg,
    },
    statsRow: {
      flexDirection: "row",
      gap: theme.spacing.md,
      marginBottom: theme.spacing.lg,
    },
    statCard: {
      flex: 1,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.lg,
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    statValue: {
      fontSize: theme.typography.heading2.fontSize,
      fontWeight: "700",
      color: theme.colors.primary,
    },
    statLabel: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.textSecondary,
      marginTop: theme.spacing.xs,
    },
    buttons: {
      flexDirection: "row",
      gap: theme.spacing.md,
      justifyContent: "center",
      marginTop: theme.spacing.xxxl,
    },
    primaryBtn: {
      flex: 1,
      height: 48,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.lg,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryText: {
      fontSize: theme.typography.bodyBold.fontSize,
      fontWeight: "600",
      color: "#FFFFFF",
    },
    secondaryBtn: {
      flex: 1,
      height: 48,
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.borderRadius.lg,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    secondaryText: {
      fontSize: theme.typography.bodyBold.fontSize,
      fontWeight: "600",
      color: theme.colors.text,
    },
  });

  const grammarCount = corrections.filter((c) => c.type === "grammar").length;

  return (
    <View style={s.container}>
      <ScrollView style={s.scroll} contentContainerStyle={{ maxWidth: 800, alignSelf: "center", width: "100%" }}>
        <Text style={s.title}>会话报告</Text>
        <Text style={s.subtitle}>以下是本次对话的学习总结</Text>

        <View style={s.statsRow}>
          <View style={s.statCard}>
            <Text style={s.statValue}>{corrections.length}</Text>
            <Text style={s.statLabel}>纠正总数</Text>
          </View>
          <View style={s.statCard}>
            <Text style={s.statValue}>{grammarCount}</Text>
            <Text style={s.statLabel}>语法错误</Text>
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>错误类型分布</Text>
          <ErrorDistribution corrections={corrections} />
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>纠错详情</Text>
          <CorrectionList corrections={corrections} />
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>改进建议</Text>
          <Text style={{ fontSize: theme.typography.body.fontSize, color: theme.colors.textSecondary, lineHeight: 24 }}>
            {corrections.length === 0
              ? "本次对话表现很好！继续保持流利度和自信。尝试使用更多样的句式和词汇。"
              : grammarCount > 3
                ? "建议重点复习语法基础，特别是时态和介词使用。多听多练，注意模仿母语者的表达方式。"
                : "有几个小错误，但整体不错。建议在下次对话中尝试使用更复杂的句式。"}
          </Text>
        </View>

        <View style={s.buttons}>
          <Pressable style={s.secondaryBtn} onPress={() => router.replace("/(tabs)")}>
            <Text style={s.secondaryText}>返回首页</Text>
          </Pressable>
          <Pressable style={s.primaryBtn} onPress={() => router.replace("/(tabs)")}>
            <Text style={s.primaryText}>再来一轮</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
