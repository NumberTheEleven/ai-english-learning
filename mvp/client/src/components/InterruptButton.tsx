import { Pressable, Text, StyleSheet } from "react-native";
import { useTheme } from "../design/tokens";

interface Props {
  visible: boolean;
  onPress: () => void;
}

export function InterruptButton({ visible, onPress }: Props) {
  const { theme } = useTheme();

  if (!visible) return null;

  const s = StyleSheet.create({
    button: {
      paddingHorizontal: theme.spacing.xl,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.borderRadius.full,
      backgroundColor: theme.colors.warning,
      alignItems: "center",
    },
    label: {
      fontSize: theme.typography.bodyBold.fontSize,
      color: "#FFFFFF",
      fontWeight: "600",
    },
  });

  return (
    <Pressable onPress={onPress} style={s.button}>
      <Text style={s.label}>打断 AI</Text>
    </Pressable>
  );
}
