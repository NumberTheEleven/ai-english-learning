/**
 * Session Initialization
 * Creates a new session: DB record + load profile + load scenario + initial agenda
 */

import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { sessions, learnerProfiles, scenarios, users, topics } from "../db/schema.js";
import { loadScenario, createInitialAgenda } from "../agenda/scenario-loader.js";
import { agendaService } from "../agenda/agenda-service.js";
import type { SessionMeta, AgendaSnapshot, LearnerProfileSnapshot } from "../agents/state.js";

export interface SessionInitConfig {
  userId: number;
  scenarioCode: string; // e.g. "daily-english"
  cefrLevel?: string;
}

export interface SessionInitResult {
  sessionId: number;
  sessionMeta: SessionMeta;
  agenda: AgendaSnapshot;
  openingLine: string;
}

/**
 * Initialize a new session
 * 1. Load scenario from DB (by code)
 * 2. Create session record in PG
 * 3. Load learner profile (create if not exists)
 * 4. Create initial Teaching Agenda in Redis
 * 5. Generate opening line
 */
export async function initSession(config: SessionInitConfig): Promise<SessionInitResult> {
  const { userId, scenarioCode, cefrLevel } = config;

  console.log(`[session-init] Initializing session for user ${userId}, scenario ${scenarioCode}`);

  // 1. Load scenario config from DB
  const scenarioRows = await db
    .select()
    .from(scenarios)
    .where(eq(scenarios.code, scenarioCode))
    .limit(1);

  if (scenarioRows.length === 0) {
    throw new Error(`Scenario not found: ${scenarioCode}`);
  }

  const scenarioRow = scenarioRows[0];
  const scenario = {
    id: scenarioRow.code,
    name: scenarioRow.name,
    description: scenarioRow.description || "",
    cefrLevel: scenarioRow.cefrLevel,
    teachingPhases: (scenarioRow.teachingPhases as any[]) || [],
    vocabulary: (scenarioRow.vocabulary as string[]) || [],
    grammar: (scenarioRow.grammar as string[]) || [],
  };

  // Determine CEFR level (from config, user profile, or scenario default)
  let effectiveCefr = cefrLevel;
  if (!effectiveCefr) {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    effectiveCefr = user?.cefrLevel || scenarioRow.cefrLevel || "B1";
  }

  // 2. Create session record (scenarioId is integer FK to scenarios table)
  const [sessionRecord] = await db.insert(sessions).values({
    userId,
    scenarioId: scenarioRow.id,
    phase: "init",
    startedAt: new Date(),
    metadata: { cefrLevel: effectiveCefr, scenarioCode },
  }).returning();

  const sessionId = sessionRecord.id;

  // 3. Load or create learner profile
  const existingProfiles = await db
    .select()
    .from(learnerProfiles)
    .where(eq(learnerProfiles.userId, userId))
    .limit(1);

  let profileRow: typeof existingProfiles[number] | undefined;
  if (existingProfiles.length === 0) {
    const [inserted] = await db.insert(learnerProfiles).values({
      userId,
      cefrLevel: effectiveCefr as any,
      vocabMastery: {},
      grammarWeakness: {},
      pronunciationWeakness: {},
      stats: { totalSessions: 0, totalPracticeMinutes: 0, lastSessionDate: null, streakDays: 0 },
    }).returning();
    profileRow = inserted;
  } else {
    profileRow = existingProfiles[0];
  }

  // Build learner profile snapshot for teaching engine
  const learnerProfile = buildLearnerSnapshot(profileRow);

  // 4. Create initial Teaching Agenda in Redis
  const initialAgenda = createInitialAgenda(scenario, userId);
  await agendaService.createAgenda(sessionId, initialAgenda);

  // 5. Build session metadata
  const sessionMeta: SessionMeta = {
    sessionId,
    userId,
    scenarioId: scenarioCode,
    scenarioName: scenarioRow.name,
    aiRole: scenarioRow.aiRole || "Friendly conversation partner",
    cefrLevel: effectiveCefr,
    sessionPhase: "warmup",
    startedAt: Date.now(),
    learnerProfile,
  };

  // 6. Convert agenda to snapshot
  const agenda: AgendaSnapshot = {
    currentPhase: initialAgenda.currentPhase,
    phaseProgress: initialAgenda.phaseProgress,
    activeFocus: {
      vocabulary: initialAgenda.activeFocus?.vocabulary || [],
      grammarPoint: initialAgenda.activeFocus?.grammarPoint || null,
    },
    fatigueIndicator: initialAgenda.userSnapshot?.fatigueIndicator || 0,
    decisions: {
      difficultyDelta: initialAgenda.decisions?.difficultyDelta || 0,
      shouldWrapup: initialAgenda.decisions?.shouldWrapup || false,
    },
    ledger: {
      coveredVocabulary: initialAgenda.ledger?.coveredVocabulary || [],
      coveredGrammar: initialAgenda.ledger?.coveredGrammar || [],
    },
  };

  // 7. Opening line — select a random topic for this scenario and use its sampleOpening
  const openingLine = await selectOpeningLine(scenarioRow.id, learnerProfile);

  // 8. Update session phase to warmup
  await db
    .update(sessions)
    .set({ phase: "warmup" })
    .where(eq(sessions.id, sessionId));

  console.log(`[session-init] Session ${sessionId} ready: ${scenario.name}`);

  return {
    sessionId,
    sessionMeta,
    agenda,
    openingLine,
  };
}

/**
 * Build a lean learner profile snapshot for the teaching engine.
 * Extracts key signals without passing the entire heavy profile.
 */
function buildLearnerSnapshot(profile: any): LearnerProfileSnapshot {
  const vocab = (profile.vocabMastery || {}) as Record<string, { status?: string; firstSeen?: string; lastReviewed?: string; errorCount?: number }>;
  const grammar = (profile.grammarWeakness || {}) as Record<string, { errorRate?: number; lastSessionCount?: number; trend?: string }>;
  const subs = (profile.cefrSubScores || {}) as { vocabulary?: number; grammar?: number; pronunciation?: number; fluency?: number };
  const stats = (profile.stats || {}) as { totalSessions?: number; totalPracticeMinutes?: number };

  // Top 10 known vocab (status "familiar" or "mastered"), sorted by recency
  const knownVocabSample = Object.entries(vocab)
    .filter(([_, v]) => v.status === "familiar" || v.status === "mastered")
    .sort((a, b) => (b[1].lastReviewed || "").localeCompare(a[1].lastReviewed || ""))
    .slice(0, 10)
    .map(([word]) => word);

  // Grammar weaknesses with errorRate > 0.3, sorted by errorRate desc
  const grammarWeaknessList = Object.entries(grammar)
    .filter(([_, v]) => (v.errorRate || 0) > 0.3)
    .sort((a, b) => (b[1].errorRate || 0) - (a[1].errorRate || 0))
    .map(([point, v]) => ({ point, errorRate: v.errorRate || 0 }));

  const totalSessions = stats.totalSessions || 0;
  const isNewUser = totalSessions < 3;

  return {
    cefrLevel: profile.cefrLevel || "B1",
    subScores: {
      vocabulary: subs.vocabulary || 0,
      grammar: subs.grammar || 0,
      pronunciation: subs.pronunciation || 0,
      fluency: subs.fluency || 0,
    },
    knownVocabSample,
    grammarWeaknessList,
    totalSessions,
    isNewUser,
  };
}

/**
 * Select a random topic for the scenario and return its sampleOpening.
 * For new users (totalSessions < 3), prefer beginner-friendly topics (difficulty <= 2)
 * to lower the entry barrier and build confidence before tackling harder material.
 */
export async function selectOpeningLine(scenarioId: number, learnerProfile: LearnerProfileSnapshot): Promise<string> {
  try {
    const isNewUser = learnerProfile.isNewUser;

    // Query topics for this scenario, prefer easier ones for new users
    let topicRows = await db
      .select()
      .from(topics)
      .where(eq(topics.scenarioId, scenarioId))
      .limit(50);

    if (topicRows.length === 0) {
      return "Hi there! I'm your English conversation partner today. What would you like to chat about?";
    }

    // For new users: filter to easier topics (difficulty <= 2) for a gentler start
    if (isNewUser) {
      const easyTopics = topicRows.filter(t => (t.difficulty ?? 5) <= 2);
      if (easyTopics.length > 0) {
        topicRows = easyTopics;
      }
      // Fallback: if no easy topics exist, use all topics
    }

    // Pick a random topic
    const randomTopic = topicRows[Math.floor(Math.random() * topicRows.length)];
    console.log(`[session-init] Selected topic "${randomTopic.title}" (difficulty=${randomTopic.difficulty}, isNewUser=${isNewUser})`);

    return randomTopic.sampleOpening;
  } catch (err) {
    console.warn("[session-init] Failed to select topic opening, using fallback:", (err as Error).message);
    return "Hi there! I'm your English conversation partner today. Let's get started — how are you doing today?";
  }
}
