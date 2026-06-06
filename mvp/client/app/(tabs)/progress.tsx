import { View, Text, ScrollView, StyleSheet, Pressable } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../../src/contexts/ThemeContext";
import { useAuth } from "../../src/contexts/AuthContext";
import { StatsCard } from "../../src/components/StatsCard";
import { CEFRProgressBar } from "../../src/components/CEFRProgressBar";

export default function ProgressPage() {
  const { theme } = useTheme();
  const { cefrLevel } = useAuth();

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    scroll: { padding: theme.spacing.xl },
    pageTitle: {
      fontSize: theme.typography.heading1.fontSize,
      fontWeight: "700",
      color: theme.colors.text,
      marginBottom: theme.spacing.xl,
    },
    statsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.md,
      marginBottom: theme.spacing.xl,
    },
    section: { marginBottom: theme.spacing.xl },
    empty: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingVertical: 100,
    },
    emptyIcon: { fontSize: 48, marginBottom: theme.spacing.lg },
    emptyTitle: {
      fontSize: theme.typography.heading2.fontSize,
      fontWeight: "600",
      color: theme.colors.text,
      marginBottom: theme.spacing.sm,
    },
    emptySub: {
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.textSecondary,
      textAlign: "center",
      marginBottom: theme.spacing.xl,
    },
    ctaButton: {
      height: 48,
      paddingHorizontal: theme.spacing.xxxl,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.lg,
      alignItems: "center",
      justifyContent: "center",
    },
    ctaText: {
      fontSize: theme.typography.bodyBold.fontSize,
      fontWeight: "600",
      color: "#FFFFFF",
    },
  });

  const hasData = false;

  if (!hasData) {
    return (
      <View style={s.container}>
        <View style={s.empty}>
          <Text style={s.emptyIcon}>📊</Text>
          <Text style={s.emptyTitle}>还没有学习记录</Text>
          <Text style={s.emptySub}>
            完成一次英语对话后，{'\n'}你的学习数据将在这里展示
          </Text>
          <Pressable style={s.ctaButton} onPress={() => router.push("/(tabs)")}>
            <Text style={s.ctaText}>开始第一次对话</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={s.container}>
      <ScrollView style={s.scroll} contentContainerStyle={{ maxWidth: 800, alignSelf: "center", width: "100%" }}>
        <Text style={s.pageTitle}>学习进度</Text>

        <View style={s.statsRow}>
          <StatsCard label="对话次数" value={0} icon="💬" />
          <StatsCard label="总时长(min)" value={0} icon="⏱" />
          <StatsCard label="平均分数" value="--" icon="⭐" />
          <StatsCard label="活跃天数" value={0} icon="📅" />
        </View>

        <View style={s.section}>
          <CEFRProgressBar currentLevel={cefrLevel} progress={0} />
        </View>
      </ScrollView>
    </View>
  );
}
