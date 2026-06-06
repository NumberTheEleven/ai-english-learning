import { View, Text, Pressable, StyleSheet } from "react-native";
import { useTheme } from "../design/tokens";
import type { ScenarioInfo } from "../types/api";

interface Props {
  scenario: ScenarioInfo;
  onPress: (scenario: ScenarioInfo) => void;
}

export function ScenarioCard({ scenario, onPress }: Props) {
  const { theme } = useTheme();
  const s = StyleSheet.create({
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.xl,
      padding: theme.spacing.xl,
      borderWidth: 1,
      borderColor: theme.colors.border,
      ...(theme as any).shadow?.md ? { boxShadow: (theme as any).shadow.md } : {},
    },
    name: {
      fontSize: theme.typography.heading3.fontSize,
      fontWeight: "600",
      color: theme.colors.text,
      marginBottom: theme.spacing.xs,
    },
    description: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.textSecondary,
      marginBottom: theme.spacing.md,
      lineHeight: 20,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    levelBadge: {
      backgroundColor: theme.colors.primaryLight,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      borderRadius: theme.borderRadius.sm,
    },
    levelText: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.primary,
      fontWeight: "600",
    },
    phaseBadge: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.textMuted,
    },
  });

  return (
    <Pressable onPress={() => onPress(scenario)}>
      <View style={s.card}>
        <Text style={s.name}>{scenario.name}</Text>
        <Text style={s.description} numberOfLines={2}>
          {scenario.description}
        </Text>
        <View style={s.metaRow}>
          <View style={s.levelBadge}>
            <Text style={s.levelText}>{scenario.cefrLevel}</Text>
          </View>
          <Text style={s.phaseBadge}>{scenario.phases.length} 个阶段</Text>
        </View>
      </View>
    </Pressable>
  );
}
