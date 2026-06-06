import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../../design/tokens";
import type { Correction } from "../../types/api";

interface Props {
  corrections: Correction[];
}

export function CorrectionList({ corrections }: Props) {
  const { theme } = useTheme();

  const s = StyleSheet.create({
    container: { gap: theme.spacing.md },
    empty: {
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.textMuted,
      textAlign: "center",
      paddingVertical: theme.spacing.xxxl,
    },
    item: {
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.lg,
      borderLeftWidth: 4,
      borderLeftColor: theme.colors.warning,
    },
    errorRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.xs,
    },
    original: {
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.error,
      textDecorationLine: "line-through",
    },
    arrow: {
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.textMuted,
    },
    correction: {
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.success,
      fontWeight: "600",
    },
    typeBadge: {
      backgroundColor: theme.colors.primaryLight,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      borderRadius: theme.borderRadius.sm,
      alignSelf: "flex-start",
      marginBottom: theme.spacing.xs,
    },
    typeText: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.primary,
    },
    explanation: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.textSecondary,
    },
  });

  if (corrections.length === 0) {
    return <Text style={s.empty}>没有发现错误，很棒！</Text>;
  }

  return (
    <View style={s.container}>
      {corrections.map((corr, i) => (
        <View key={i} style={s.item}>
          <View style={s.typeBadge}>
            <Text style={s.typeText}>
              {corr.type === "grammar" ? "语法" : corr.type === "word_choice" ? "用词" : corr.type === "collocation" ? "搭配" : "表达"}
            </Text>
          </View>
          <View style={s.errorRow}>
            <Text style={s.original}>{corr.original}</Text>
            <Text style={s.arrow}>→</Text>
            <Text style={s.correction}>{corr.correction}</Text>
          </View>
          <Text style={s.explanation}>{corr.explanation_zh}</Text>
        </View>
      ))}
    </View>
  );
}
