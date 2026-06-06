import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../design/tokens";
import type { ChatMessage } from "../hooks/useVoiceChat";

interface Props {
  message: ChatMessage;
}

export function ChatBubble({ message }: Props) {
  const { theme } = useTheme();
  const isUser = message.role === "user";

  const s = StyleSheet.create({
    container: {
      flexDirection: "row",
      justifyContent: isUser ? "flex-end" : "flex-start",
      marginBottom: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
    },
    bubble: {
      maxWidth: "80%",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.borderRadius.xl,
      borderBottomRightRadius: isUser ? theme.borderRadius.sm : theme.borderRadius.xl,
      borderBottomLeftRadius: isUser ? theme.borderRadius.xl : theme.borderRadius.sm,
      backgroundColor: isUser ? theme.colors.userBubble : theme.colors.aiBubble,
    },
    text: {
      fontSize: theme.typography.body.fontSize,
      lineHeight: theme.typography.body.lineHeight,
      color: isUser ? "#FFFFFF" : theme.colors.text,
      opacity: message.isInterim ? 0.6 : 1,
      fontStyle: message.isInterim ? "italic" : "normal",
    },
    senderLabel: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.textMuted,
      marginBottom: theme.spacing.xs,
      marginLeft: theme.spacing.lg,
    },
  });

  return (
    <View>
      {!isUser && <Text style={s.senderLabel}>AI Tutor</Text>}
      <View style={s.container}>
        <View style={s.bubble}>
          <Text style={s.text}>{message.text || "..."}</Text>
        </View>
      </View>
    </View>
  );
}
