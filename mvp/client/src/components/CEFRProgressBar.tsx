import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../design/tokens";

const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

interface Props {
  currentLevel: string;
  progress: number;
}

export function CEFRProgressBar({ currentLevel, progress }: Props) {
  const { theme } = useTheme();
  const currentIdx = CEFR_LEVELS.indexOf(currentLevel);

  const s = StyleSheet.create({
    container: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.xl,
      padding: theme.spacing.xl,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    title: {
      fontSize: theme.typography.heading3.fontSize,
      fontWeight: "600",
      color: theme.colors.text,
      marginBottom: theme.spacing.xl,
    },
    levelsRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: theme.spacing.md,
    },
    levelLabel: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.textSecondary,
    },
    activeLevel: {
      color: theme.colors.primary,
      fontWeight: "700",
    },
    barContainer: {
      height: 12,
      backgroundColor: theme.colors.surfaceAlt,
      borderRadius: 6,
      overflow: "hidden",
    },
    barFill: {
      height: "100%",
      backgroundColor: theme.colors.primary,
      borderRadius: 6,
      width: `${Math.min(100, Math.max(0, progress))}%`,
    },
    progressText: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.textSecondary,
      marginTop: theme.spacing.sm,
      textAlign: "center",
    },
  });

  return (
    <View style={s.container}>
      <Text style={s.title}>CEFR 等级进度</Text>
      <View style={s.levelsRow}>
        {CEFR_LEVELS.map((level, i) => (
          <Text
            key={level}
            style={[s.levelLabel, i === currentIdx && s.activeLevel]}
          >
            {level}
          </Text>
        ))}
      </View>
      <View style={s.barContainer}>
        <View style={s.barFill} />
      </View>
      <Text style={s.progressText}>
        当前 {currentLevel} · 完成度 {progress}%
      </Text>
    </View>
  );
}
