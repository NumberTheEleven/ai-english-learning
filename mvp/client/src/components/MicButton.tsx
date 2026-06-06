import { Pressable, View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { useTheme } from "../design/tokens";
import type { ChatStatus } from "../hooks/useVoiceChat";

interface Props {
  status: ChatStatus;
  onPress: () => void;
  disabled?: boolean;
}

const STATE_LABELS: Record<ChatStatus, string> = {
  idle: "点击开始",
  connecting: "连接中",
  ready: "开始说话",
  listening: "正在聆听...",
  processing: "处理中",
  playing: "AI 回复中",
  error: "连接失败",
};

export function MicButton({ status, onPress, disabled }: Props) {
  const { theme } = useTheme();

  const isActive = status === "listening" || status === "processing";
  const isPlaying = status === "playing";
  const isDisabled = disabled || status === "connecting";

  const s = StyleSheet.create({
    wrapper: { alignItems: "center", gap: theme.spacing.md },
    button: {
      width: 80,
      height: 80,
      borderRadius: 40,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: isActive
        ? theme.colors.error
        : isPlaying
          ? theme.colors.primary
          : theme.colors.primaryLight,
      opacity: isDisabled ? 0.5 : 1,
      ...(isActive
        ? { boxShadow: `0 0 0 8px ${theme.colors.error}22` }
        : {}),
    },
    icon: {
      fontSize: 28,
    },
    label: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.textSecondary,
    },
  });

  return (
    <View style={s.wrapper}>
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        style={s.button}
      >
        {isDisabled ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : (
          <Text style={s.icon}>
            {isActive ? "⏹" : isPlaying ? "🔊" : "🎤"}
          </Text>
        )}
      </Pressable>
      <Text style={s.label}>{STATE_LABELS[status]}</Text>
    </View>
  );
}
