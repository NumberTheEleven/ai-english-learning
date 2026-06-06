import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../design/tokens";
import type { ChatStatus } from "../hooks/useVoiceChat";

interface Props {
  status: ChatStatus;
}

const STATUS_INFO: Record<ChatStatus, { color: string; label: string }> = {
  idle: { color: "#94A3B8", label: "未连接" },
  connecting: { color: "#F59E0B", label: "连接中..." },
  ready: { color: "#10B981", label: "已连接" },
  listening: { color: "#EF4444", label: "录音中" },
  processing: { color: "#F59E0B", label: "处理中" },
  playing: { color: "#3B82F6", label: "AI 回复中" },
  error: { color: "#EF4444", label: "连接失败" },
};

export function ConnectionStatus({ status }: Props) {
  const { theme } = useTheme();
  const info = STATUS_INFO[status] || STATUS_INFO.idle;

  const s = StyleSheet.create({
    container: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: info.color,
    },
    label: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.textSecondary,
    },
  });

  return (
    <View style={s.container}>
      <View style={s.dot} />
      <Text style={s.label}>{info.label}</Text>
    </View>
  );
}
