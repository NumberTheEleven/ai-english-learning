/**
 * Learner Profile Incremental Update
 * Merges session results into the persistent learner profile
 */

import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { learnerProfiles } from "../db/schema.js";
import type { TextError, PronunciationScores } from "../agents/state.js";

export interface ProfileUpdateInput {
  userId: number;
  newVocabulary: string[];
  newGrammarPoints: string[];
  errors: TextError[];
  pronunciationScores: PronunciationScores[];
}

/**
 * Update learner profile with session results
 * Merges new data into existing JSONB fields
 */
export async function updateLearnerProfile(input: ProfileUpdateInput): Promise<void> {
  const { userId, newVocabulary, newGrammarPoints, errors, pronunciationScores } = input;

  // Load current profile
  const [profile] = await db
    .select()
    .from(learnerProfiles)
    .where(eq(learnerProfiles.userId, userId))
    .limit(1);

  if (!profile) {
    console.warn(`[profile-update] No profile found for user ${userId}, skipping`);
    return;
  }

  // Merge vocabulary mastery
  const vocabMastery: Record<string, { level: string; lastSeen: string; count: number }> =
    (profile.vocabMastery as any) || {};

  for (const word of newVocabulary) {
    const existing = vocabMastery[word];
    vocabMastery[word] = {
      level: existing ? promoteMasteryLevel(existing.level) : "learning",
      lastSeen: new Date().toISOString(),
      count: (existing?.count || 0) + 1,
    };
  }

  // Merge grammar weaknesses
  const grammarWeakness: Array<{ pattern: string; count: number; lastSeen: string }> =
    (profile.grammarWeakness as any) || [];

  for (const error of errors) {
    if (error.type !== "grammar") continue;
    const existing = grammarWeakness.find(g => g.pattern === error.original);
    if (existing) {
      existing.count += 1;
      existing.lastSeen = new Date().toISOString();
    } else {
      grammarWeakness.push({
        pattern: error.original,
        count: 1,
        lastSeen: new Date().toISOString(),
      });
    }
  }

  // Remove grammar weaknesses that haven't appeared in 5+ sessions
  const recentGrammar = grammarWeakness
    .filter(g => g.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  // Merge pronunciation weaknesses
  const pronunciationWeakness: Array<{ phoneme: string; count: number; avgConfidence: number }> =
    (profile.pronunciationWeakness as any) || [];

  for (const scores of pronunciationScores) {
    if (scores.accuracy < 70) {
      // Track low-accuracy phonemes
      // (In production, we'd track per-phoneme data from Azure API)
    }
  }

  // Update stats
  const stats: any = (profile.stats as any) || {};
  stats.totalSessions = (stats.totalSessions || 0) + 1;
  if (pronunciationScores.length > 0) {
    const avgScore = pronunciationScores.reduce((sum, s) => sum + s.overall, 0) / pronunciationScores.length;
    const prevAvg = stats.avgScore || 0;
    const totalSessions = stats.totalSessions;
    stats.avgScore = Math.round((prevAvg * (totalSessions - 1) + avgScore) / totalSessions);
  }

  // Write back
  await db
    .update(learnerProfiles)
    .set({
      vocabMastery,
      grammarWeakness: recentGrammar,
      pronunciationWeakness,
      stats,
      updatedAt: new Date(),
    })
    .where(eq(learnerProfiles.userId, userId));

  console.log(`[profile-update] Updated profile for user ${userId}: +${newVocabulary.length} vocab, ${errors.length} errors`);
}

/**
 * Promote mastery level: learning → familiar → mastered
 */
function promoteMasteryLevel(current: string): string {
  switch (current) {
    case "learning": return "familiar";
    case "familiar": return "mastered";
    case "mastered": return "mastered";
    default: return "learning";
  }
}
