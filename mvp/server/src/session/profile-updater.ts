/**
 * Session-End Topic Profile Updater
 *
 * Updates the learner's topic-level mastery after each session round,
 * then inserts a topic_history record for audit and trend analysis.
 *
 * Covers: R-107 (会话结束知识画像更新)
 */

import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { learnerProfiles, topicHistory } from "../db/schema.js";

export interface TopicUpdateData {
  userId: number;
  topicId: number;
  sessionId: number;
  roundIndex: number;
  heardRatio: number;
  grammarErrorDensity?: number;
  pronunciationAvgScore?: number;
}

/**
 * Merge the current round's results into the learner's topic profile
 * and append a history row for longitudinal tracking.
 */
export async function updateTopicProfile(data: TopicUpdateData): Promise<void> {
  const [profile] = await db
    .select()
    .from(learnerProfiles)
    .where(eq(learnerProfiles.userId, data.userId));

  if (!profile) {
    console.warn(
      `[profile-updater] No learner profile found for user ${data.userId}, skipping topic update`,
    );
    return;
  }

  const topicProfile = (profile.topicProfile as Record<string, any>) || {};
  const key = String(data.topicId);
  const existing = topicProfile[key] || {
    timesPracticed: 0,
    lastPracticedAt: null,
    masteryLevel: 0.5,
    totalHeardRatio: 1.0,
  };

  // ---- mastery delta calculation ----
  const errorPenalty = (data.grammarErrorDensity || 0) * 0.3;
  const pronunciationBonus = ((data.pronunciationAvgScore || 0.7) - 0.7) * 0.2;
  const masteryDelta = pronunciationBonus - errorPenalty;

  // ---- update topic profile entry ----
  const newMasteryLevel = Math.max(
    0,
    Math.min(1, existing.masteryLevel + masteryDelta),
  );
  const newTimesPracticed = existing.timesPracticed + 1;
  const newHeardRatio =
    (existing.totalHeardRatio * existing.timesPracticed + data.heardRatio) /
    newTimesPracticed;

  topicProfile[key] = {
    timesPracticed: newTimesPracticed,
    lastPracticedAt: new Date().toISOString(),
    masteryLevel: newMasteryLevel,
    totalHeardRatio: newHeardRatio,
  };

  await db
    .update(learnerProfiles)
    .set({ topicProfile, updatedAt: new Date() })
    .where(eq(learnerProfiles.userId, data.userId));

  // ---- insert topic_history record ----
  await db.insert(topicHistory).values({
    userId: data.userId,
    topicId: data.topicId,
    sessionId: data.sessionId,
    roundIndex: data.roundIndex,
    heardRatio: String(data.heardRatio),
    masteryDelta: String(masteryDelta),
  });

  console.log(
    `[profile-updater] Updated topic ${data.topicId} for user ${data.userId}: ` +
      `mastery=${newMasteryLevel.toFixed(2)} delta=${masteryDelta.toFixed(3)}`,
  );
}
