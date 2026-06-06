import { View, Text, ScrollView, StyleSheet, Pressable } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "../src/contexts/ThemeContext";
import type { AbilityScore } from "../src/types/ability";

const DIM_LABELS: Record<string, string> = {
  grammar: "语法准确度",
  vocabulary: "词汇能力",
  pronunciation: "发音",
  fluency: "流利度",
};

const DIM_COLORS: Record<string, string> = {
  grammar: "#3B82F6",
  vocabulary: "#8B5CF6",
  pronunciation: "#F59E0B",
  fluency: "#10B981",
};

export default function PlacementResultPage() {
  const { theme } = useTheme();
  const params = useLocalSearchParams<{ result?: string }>();

  let result: AbilityScore | null = null;
  try {
    result = params.result ? JSON.parse(params.result) : null;
  } catch {
    // ignore
  }

  if (!result) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.background }}>
        <Text style={{ fontSize: theme.typography.body.fontSize, color: theme.colors.textMuted }}>
          没有测评数据
        </Text>
        <Pressable
          style={{ marginTop: theme.spacing.xl, padding: theme.spacing.lg, backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.lg }}
          onPress={() => router.replace("/placement")}
        >
          <Text style={{ color: "#FFFFFF", fontWeight: "600" }}>开始测评</Text>
        </Pressable>
      </View>
    );
  }

  const dimensions = [
    { key: "grammar", value: result.grammar },
    { key: "vocabulary", value: result.vocabulary },
    { key: "pronunciation", value: result.pronunciation },
    { key: "fluency", value: result.fluency },
  ] as const;

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    scroll: { padding: theme.spacing.xl },
    inner: { maxWidth: 700, alignSelf: "center", width: "100%" },
    title: {
      fontSize: theme.typography.heading1.fontSize,
      fontWeight: "700",
      color: theme.colors.text,
      textAlign: "center",
      marginTop: theme.spacing.xxxl,
    },
    subtitle: {
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.textSecondary,
      textAlign: "center",
      marginTop: theme.spacing.sm,
      marginBottom: theme.spacing.xxxl,
    },
    scoreCard: {
      backgroundColor: theme.colors.primaryLight,
      borderRadius: theme.borderRadius.xl,
      padding: theme.spacing.xxxl,
      alignItems: "center",
      marginBottom: theme.spacing.xxxl,
    },
    scoreValue: {
      fontSize: 56,
      fontWeight: "700",
      color: theme.colors.primary,
    },
    scoreUnit: {
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.primary,
      marginTop: theme.spacing.xs,
    },
    cefrBadge: {
      backgroundColor: theme.colors.primary,
      paddingHorizontal: theme.spacing.xl,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.borderRadius.full,
      marginTop: theme.spacing.lg,
    },
    cefrText: {
      fontSize: theme.typography.heading3.fontSize,
      fontWeight: "700",
      color: "#FFFFFF",
    },
    confidence: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.textSecondary,
      marginTop: theme.spacing.sm,
    },
    section: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.xl,
      padding: theme.spacing.xl,
      marginBottom: theme.spacing.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    sectionTitle: {
      fontSize: theme.typography.heading3.fontSize,
      fontWeight: "600",
      color: theme.colors.text,
      marginBottom: theme.spacing.lg,
    },
    dimRow: {
      marginBottom: theme.spacing.lg,
    },
    dimLabelRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: theme.spacing.xs,
    },
    dimLabel: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.textSecondary,
    },
    dimValue: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.text,
      fontWeight: "600",
    },
    dimBarBg: {
      height: 12,
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: 6,
      overflow: "hidden",
    },
    dimBar: {
      height: "100%",
      borderRadius: 6,
    },
    startBtn: {
      height: 56,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.xl,
      alignItems: "center",
      justifyContent: "center",
      marginTop: theme.spacing.xl,
      marginBottom: theme.spacing.xxxl,
    },
    startText: {
      fontSize: theme.typography.heading3.fontSize,
      fontWeight: "600",
      color: "#FFFFFF",
    },
    metaRow: {
      flexDirection: "row",
      justifyContent: "center",
      gap: theme.spacing.xxxl,
      marginTop: theme.spacing.md,
    },
    metaItem: {
      alignItems: "center",
    },
    metaValue: {
      fontSize: theme.typography.heading3.fontSize,
      fontWeight: "700",
      color: theme.colors.text,
    },
    metaLabel: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.textMuted,
      marginTop: 2,
    },
  });

  return (
    <View style={s.container}>
      <ScrollView style={s.scroll} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={s.inner}>
          <Text style={s.title}>测评结果</Text>
          <Text style={s.subtitle}>以下是你的英语能力评估</Text>

          <View style={s.scoreCard}>
            <Text style={s.scoreValue}>{result.overall}</Text>
            <Text style={s.scoreUnit}>综合能力值</Text>
            <View style={s.cefrBadge}>
              <Text style={s.cefrText}>≈ {result.cefrLevel}</Text>
            </View>
            <View style={s.metaRow}>
              <View style={s.metaItem}>
                <Text style={s.metaValue}>{result.rounds}</Text>
                <Text style={s.metaLabel}>测评轮数</Text>
              </View>
              <View style={s.metaItem}>
                <Text style={s.metaValue}>{Math.round(result.confidence * 100)}%</Text>
                <Text style={s.metaLabel}>置信度</Text>
              </View>
            </View>
          </View>

          <View style={s.section}>
            <Text style={s.sectionTitle}>各维度评分</Text>
            {dimensions.map(({ key, value }) => (
              <View key={key} style={s.dimRow}>
                <View style={s.dimLabelRow}>
                  <Text style={s.dimLabel}>{DIM_LABELS[key]}</Text>
                  <Text style={s.dimValue}>{value} 分</Text>
                </View>
                <View style={s.dimBarBg}>
                  <View
                    style={[
                      s.dimBar,
                      {
                        width: `${(value / 1000) * 100}%`,
                        backgroundColor: DIM_COLORS[key] || "#94A3B8",
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>

          <Pressable style={s.startBtn} onPress={() => router.replace("/(tabs)")}>
            <Text style={s.startText}>开始学习</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
