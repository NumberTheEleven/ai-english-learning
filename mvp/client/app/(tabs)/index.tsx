import { useState } from "react";
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, Pressable } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../../src/contexts/ThemeContext";
import { useAuth } from "../../src/contexts/AuthContext";
import { useScenarios } from "../../src/hooks/useScenarios";
import { ScenarioCard } from "../../src/components/ScenarioCard";
import { httpService } from "../../src/services/http.service";
import type { ScenarioInfo } from "../../src/types/api";

export default function HomePage() {
  const { theme } = useTheme();
  const { nickname, abilityScore } = useAuth();
  const { scenarios, loading, error } = useScenarios();
  const [startingCode, setStartingCode] = useState<string | null>(null);

  const handleScenarioPress = async (scenario: ScenarioInfo) => {
    setStartingCode(scenario.code);
    try {
      const res = await httpService.createSession(scenario.code);
      const session = res.session;
      router.push({
        pathname: "/chat",
        params: {
          sessionId: session.sessionId,
          scenarioCode: scenario.code,
          scenarioName: scenario.name,
          openingLine: session.openingLine,
          cefrLevel: abilityScore?.cefrLevel || "B1",
        },
      });
    } catch {
      setStartingCode(null);
    }
  };

  const scoreDisplay = abilityScore?.overall ? `${abilityScore.overall}分` : null;
  const cefrDisplay = abilityScore?.cefrLevel || null;

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: theme.spacing.xl,
      paddingTop: theme.spacing.lg,
    },
    greeting: {
      fontSize: theme.typography.heading1.fontSize,
      fontWeight: "700",
      color: theme.colors.text,
    },
    userName: { color: theme.colors.primary },
    userBadge: {
      backgroundColor: theme.colors.primaryLight,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.borderRadius.full,
    },
    userBadgeText: {
      fontSize: theme.typography.caption.fontSize,
      color: theme.colors.primary,
      fontWeight: "600",
    },
    sectionTitle: {
      fontSize: theme.typography.heading2.fontSize,
      fontWeight: "600",
      color: theme.colors.text,
      paddingHorizontal: theme.spacing.xl,
      marginTop: theme.spacing.xl,
      marginBottom: theme.spacing.lg,
    },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      paddingHorizontal: theme.spacing.lg,
      gap: theme.spacing.lg,
    },
    cardWrapper: { width: "30%", minWidth: 280, flex: 1 },
    loading: { flex: 1, justifyContent: "center", alignItems: "center" },
    error: {
      fontSize: theme.typography.body.fontSize,
      color: theme.colors.error,
      textAlign: "center",
      marginTop: theme.spacing.xxxl,
    },
  });

  if (loading) {
    return (
      <View style={[s.container, s.loading]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.greeting}>
          你好，<Text style={s.userName}>{nickname || "同学"}</Text>
        </Text>
        {scoreDisplay && (
          <View style={s.userBadge}>
            <Text style={s.userBadgeText}>{cefrDisplay} · {scoreDisplay}</Text>
          </View>
        )}
      </View>

      <Text style={s.sectionTitle}>选择学习场景</Text>

      {error ? (
        <Text style={s.error}>无法加载场景列表：{error}{"\n"}请确保后端服务正在运行</Text>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
          <View style={s.grid}>
            {scenarios.map((scenario) => (
              <View key={scenario.code} style={s.cardWrapper}>
                <ScenarioCard
                  scenario={scenario}
                  onPress={handleScenarioPress}
                />
                {startingCode === scenario.code && (
                  <ActivityIndicator style={{ marginTop: 8 }} color={theme.colors.primary} />
                )}
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
