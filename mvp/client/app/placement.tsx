import { useState, useEffect, useRef, useCallback } from "react";
import { View, Text, TextInput, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../src/contexts/ThemeContext";
import { useAuth } from "../src/contexts/AuthContext";
import type { DimensionScores, AbilityScore } from "../src/types/ability";

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8787";

interface AnswerResponse {
  round: number;
  scores: DimensionScores;
  overall: number;
  nextQuestion?: string;
  nextDifficulty?: number;
  isComplete: boolean;
  result?: AbilityScore;
}

export default function PlacementPage() {
  const { theme } = useTheme();
  const { setAbilityScore } = useAuth();
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [question, setQuestion] = useState("");
  const [round, setRound] = useState(0);
  const [maxRounds] = useState(20);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const startTest = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${BASE_URL}/placement/start`, { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (mountedRef.current) {
        setSessionId(data.sessionId);
        setQuestion(data.openingQuestion);
        setRound(data.round);
        setStarted(true);
      }
    } catch (err) {
      setError(`无法启动测试：${(err as Error).message}`);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  const submitAnswer = useCallback(async () => {
    if (!sessionId || !answer.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${BASE_URL}/placement/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, text: answer.trim() }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: AnswerResponse = await res.json();
      if (!mountedRef.current) return;

      if (data.isComplete && data.result) {
        await setAbilityScore(data.result);
        router.replace({
          pathname: "/placement-result",
          params: { result: JSON.stringify(data.result) },
        });
      } else if (data.nextQuestion) {
        setQuestion(data.nextQuestion);
        setRound(data.round);
        setAnswer("");
      }
    } catch (err) {
      setError(`提交失败：${(err as Error).message}`);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [sessionId, answer, setAbilityScore]);

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    inner: {
      flex: 1,
      maxWidth: 700,
      alignSelf: "center",
      width: "100%",
      padding: theme.spacing.xl,
    },
    title: {
      fontSize: theme.typography.heading1.fontSize,
      fontWeight: "700",
      color: theme.colors.text,
      textAlign: "center",
      marginTop: theme.spacing.xxxl,
    },
    subtitle: {
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.textSecondary,
      textAlign: "center",
      marginTop: theme.spacing.sm,
      marginBottom: theme.spacing.xxxl,
    },
    progress: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.textMuted,
      textAlign: "center",
      marginBottom: theme.spacing.xl,
    },
    questionCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.xl,
      padding: theme.spacing.xl,
      marginBottom: theme.spacing.xl,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    questionLabel: {
      fontSize: theme.typography.small.fontSize,
      color: theme.colors.textMuted,
      marginBottom: theme.spacing.md,
    },
    questionText: {
      fontSize: theme.typography.heading2.fontSize,
      fontWeight: "600",
      color: theme.colors.text,
      lineHeight: 30,
    },
    input: {
      minHeight: 100,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.lg,
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.text,
      backgroundColor: theme.colors.surface,
      textAlignVertical: "top",
    },
    submitBtn: {
      height: 52,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.lg,
      alignItems: "center",
      justifyContent: "center",
      marginTop: theme.spacing.lg,
      opacity: loading ? 0.5 : 1,
    },
    submitText: {
      fontSize: theme.typography.bodyBold.fontSize,
      fontWeight: "600",
      color: "#FFFFFF",
    },
    startBtn: {
      height: 56,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.xl,
      alignItems: "center",
      justifyContent: "center",
      marginTop: theme.spacing.xxxl,
      alignSelf: "center",
      width: 200,
    },
    startText: {
      fontSize: theme.typography.heading3.fontSize,
      fontWeight: "600",
      color: "#FFFFFF",
    },
    error: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.error,
      textAlign: "center",
      marginTop: theme.spacing.md,
    },
  });

  if (!started) {
    return (
      <View style={s.container}>
        <View style={s.inner}>
          <Text style={s.title}>能力测评</Text>
          <Text style={s.subtitle}>
            让我们了解你的英语水平{'\n'}AI 会根据你的回答自动调整难度{'\n'}共约 5-20 轮对话
          </Text>
          {error && <Text style={s.error}>{error}</Text>}
          {loading ? (
            <ActivityIndicator size="large" color={theme.colors.primary} style={{ marginTop: 40 }} />
          ) : (
            <Pressable style={s.startBtn} onPress={startTest}>
              <Text style={s.startText}>开始测试</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={s.container}>
      <View style={s.inner}>
        <Text style={s.title}>能力测评</Text>
        <Text style={s.progress}>
          第 {round}/{maxRounds} 轮
        </Text>

        <View style={s.questionCard}>
          <Text style={s.questionLabel}>请回答以下问题：</Text>
          <Text style={s.questionText}>{question}</Text>
        </View>

        <TextInput
          style={s.input}
          value={answer}
          onChangeText={setAnswer}
          placeholder="在这里输入你的回答..."
          placeholderTextColor={theme.colors.textMuted}
          multiline
          numberOfLines={4}
          editable={!loading}
        />

        {error && <Text style={s.error}>{error}</Text>}

        <Pressable
          style={[s.submitBtn, !answer.trim() && { opacity: 0.4 }]}
          onPress={submitAnswer}
          disabled={!answer.trim() || loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={s.submitText}>提交回答</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}
