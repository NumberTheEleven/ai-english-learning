import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../design/tokens";

interface Props {
  label: string;
  value: string | number;
  icon: string;
}

export function StatsCard({ label, value, icon }: Props) {
  const { theme } = useTheme();

  const s = StyleSheet.create({
    card: {
      flex: 1,
      minWidth: 140,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.xl,
      padding: theme.spacing.xl,
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    icon: { fontSize: 24, marginBottom: theme.spacing.sm },
    value: {
      fontSize: theme.typography.heading2.fontSize,
      fontWeight: "700",
      color: theme.colors.text,
    },
    label: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.textSecondary,
      marginTop: theme.spacing.xs,
    },
  });

  return (
    <View style={s.card}>
      <Text style={s.icon}>{icon}</Text>
      <Text style={s.value}>{value}</Text>
      <Text style={s.label}>{label}</Text>
    </View>
  );
}
