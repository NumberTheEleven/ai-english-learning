import { useCallback, useEffect } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "../src/contexts/ThemeContext";
import { useVoiceChat, type ChatMessage } from "../src/hooks/useVoiceChat";
import { ChatList } from "../src/components/ChatList";
import { MicButton } from "../src/components/MicButton";
import { InterruptButton } from "../src/components/InterruptButton";
import { ConnectionStatus } from "../src/components/ConnectionStatus";

export default function ChatPage() {
  const { theme } = useTheme();
  const params = useLocalSearchParams<{
    sessionId: string;
    scenarioName: string;
    openingLine: string;
  }>();

  const sessionId = Number(params.sessionId);
  const scenarioName = params.scenarioName || "对话";

  const {
    status,
    messages,
    startSession,
    startListening,
    stopListening,
    bargeIn,
    endSession,
    currentPhase,
  } = useVoiceChat();

  useEffect(() => {
    if (sessionId) {
      startSession(sessionId);
    }
    return () => { endSession(); };
  }, [sessionId]);

  const handleMicPress = useCallback(() => {
    if (status === "ready") {
      startListening();
    } else if (status === "listening") {
      stopListening();
    }
  }, [status, startListening, stopListening]);

  const handleEndSession = useCallback(() => {
    endSession();
    router.replace({
      pathname: "/report",
      params: { messages: JSON.stringify(messages) },
    });
  }, [messages, endSession]);

  const isPlaying = status === "playing";
  const canInteract = status === "ready" || status === "listening";

  const s = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: theme.spacing.xl,
      paddingVertical: theme.spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    headerLeft: { flex: 1 },
    scenarioName: {
      fontSize: theme.typography.heading3.fontSize,
      fontWeight: "600",
      color: theme.colors.text,
    },
    phaseLabel: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.textMuted,
      marginTop: 2,
    },
    endButton: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.borderRadius.md,
      backgroundColor: theme.colors.surfaceAlt,
    },
    endButtonText: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.textSecondary,
    },
    controls: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: theme.spacing.xl,
      paddingVertical: theme.spacing.lg,
      paddingHorizontal: theme.spacing.xl,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
  });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <View style={s.headerLeft}>
          <Text style={s.scenarioName}>{scenarioName}</Text>
          {currentPhase ? <Text style={s.phaseLabel}>当前阶段: {currentPhase}</Text> : null}
        </View>
        <Pressable style={s.endButton} onPress={handleEndSession}>
          <Text style={s.endButtonText}>结束对话</Text>
        </Pressable>
      </View>

      <ConnectionStatus status={status} />
      <ChatList messages={messages} />

      <View style={s.controls}>
        <InterruptButton visible={isPlaying} onPress={bargeIn} />
        <MicButton
          status={status}
          onPress={handleMicPress}
          disabled={!canInteract}
        />
      </View>
    </View>
  );
}
