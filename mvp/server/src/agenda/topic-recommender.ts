import { db } from "../db/index.js";
import { topics, learnerProfiles } from "../db/schema.js";
import { eq } from "drizzle-orm";

export interface RecommendedTopic {
  id: number;
  title: string;
  objective: string;
  sampleOpening: string;
  vocabulary: string[];
  grammar: string[];
  difficulty: number;
  reason: string;
}

export async function recommendTopic(
  userId: number,
  scenarioId: number
): Promise<RecommendedTopic> {
  // 1. Load all topics for the scenario
  const allTopics = await db.select().from(topics)
    .where(eq(topics.scenarioId, scenarioId));

  if (allTopics.length === 0) {
    throw new Error(`No topics found for scenario ${scenarioId}`);
  }

  // 2. Load user's topic profile
  const [profile] = await db.select().from(learnerProfiles)
    .where(eq(learnerProfiles.userId, userId));

  // topicProfile is not yet a defined column on learnerProfiles schema;
  // cast via any until the migration adds the JSONB column.
  const topicProfile = ((profile as any)?.topicProfile as Record<string, any>) || {};

  // 3. Score each topic with weighted algorithm
  const scored = allTopics.map(topic => {
    const history = topicProfile[String(topic.id)];
    let score = 0;
    const reasons: string[] = [];

    if (!history) {
      // New topic: high priority
      score += 50;
      reasons.push("未练习过的新话题");
    } else {
      // Forgetting curve: higher weight for longer ago
      const daysSinceLast = (Date.now() - new Date(history.lastPracticedAt).getTime()) / 86400000;
      const forgettingWeight = Math.min(daysSinceLast * 2, 40);
      score += forgettingWeight;
      if (daysSinceLast > 7) {
        reasons.push(`间隔 ${Math.round(daysSinceLast)} 天未练习`);
      }

      // Mastery level: lower mastery = higher priority
      const mastery = history.masteryLevel || 0.5;
      score += (1 - mastery) * 30;
      if (mastery < 0.4) {
        reasons.push("掌握度较低，需要加强");
      }

      // heardRatio: if user didn't fully hear, recommend again
      const heardRatio = history.totalHeardRatio || 1.0;
      if (heardRatio < 0.8) {
        score += 25;
        reasons.push("上次未完整收听");
      }
    }

    // Slight random factor to avoid deterministic repetition
    score += Math.random() * 10;

    return { topic, score, reasons };
  });

  // 4. Sort by score descending, pick top
  scored.sort((a, b) => b.score - a.score);
  const winner = scored[0];

  return {
    id: winner.topic.id,
    title: winner.topic.title,
    objective: winner.topic.objective,
    sampleOpening: winner.topic.sampleOpening,
    vocabulary: winner.topic.vocabulary as string[],
    grammar: winner.topic.grammar as string[],
    difficulty: winner.topic.difficulty,
    reason: winner.reasons.join("; ") || "综合评分最优",
  };
}
