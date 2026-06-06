import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../../design/tokens";
import type { Correction } from "../../types/api";

interface Props {
  corrections: Correction[];
}

const TYPE_COLORS: Record<string, string> = {
  grammar: "#EF4444",
  word_choice: "#F59E0B",
  unnatural_expression: "#8B5CF6",
  collocation: "#3B82F6",
};

const TYPE_LABELS: Record<string, string> = {
  grammar: "语法",
  word_choice: "用词",
  unnatural_expression: "表达",
  collocation: "搭配",
};

export function ErrorDistribution({ corrections }: Props) {
  const { theme } = useTheme();

  const dist: Record<string, number> = {};
  corrections.forEach((c) => {
    dist[c.type] = (dist[c.type] || 0) + 1;
  });

  const total = corrections.length;
  if (total === 0) {
    return (
      <Text style={{ fontSize: theme.typography.body.fontSize, color: theme.colors.textMuted, textAlign: "center" }}>
        本次无错误
      </Text>
    );
  }

  const s = StyleSheet.create({
    container: { gap: theme.spacing.md },
    title: {
      fontSize: theme.typography.heading3.fontSize,
      fontWeight: "600",
      color: theme.colors.text,
      marginBottom: theme.spacing.sm,
    },
    row: { gap: theme.spacing.sm },
    labelRow: {
      flexDirection: "row",
      justifyContent: "space-between",
    },
    barBg: {
      height: 10,
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: 5,
      overflow: "hidden",
    },
    barFill: {
      height: "100%",
      borderRadius: 5,
    },
    label: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.textSecondary,
    },
    count: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.text,
      fontWeight: "600",
    },
  });

  return (
    <View style={s.container}>
      <Text style={s.title}>错误类型分布</Text>
      {Object.entries(dist).map(([type, count]) => (
        <View key={type} style={s.row}>
          <View style={s.labelRow}>
            <Text style={s.label}>{TYPE_LABELS[type] || type}</Text>
            <Text style={s.count}>{count} 个</Text>
          </View>
          <View style={s.barBg}>
            <View
              style={[
                s.barFill,
                {
                  width: `${(count / total) * 100}%`,
                  backgroundColor: TYPE_COLORS[type] || "#94A3B8",
                },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}
