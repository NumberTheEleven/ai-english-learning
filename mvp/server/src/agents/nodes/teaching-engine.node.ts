/**
 * Teaching Engine Node
 * LLM-based strategy decision: chooses teaching strategy based on evaluation results + agenda + context
 */

import { getProviderFactory } from "../../adapters/factory.js";
import { LLMMessage } from "../../adapters/types.js";
import { MainLineState, TeachingEngineOutput, StateUpdate, TextEvaluationResult, ConversationTurn, LearnerProfileSnapshot } from "../state.js";
import { TEACHING_ENGINE_SYSTEM_PROMPT } from "../../prompts/teaching-engine.system.js";
import { db } from "../../db/index.js";
import { learnerProfiles } from "../../db/schema.js";
import { eq } from "drizzle-orm";

export async function teachingEngineNode(state: MainLineState): Promise<StateUpdate> {
  const { textEvaluation, pronunciationEvaluation, agenda, conversationHistory, sessionMeta, roundIndex, enrichedTranscript } = state;

  try {
    const factory = getProviderFactory();
    const llm = factory.getLLM("teaching-engine");

    // Load learner profile (from SessionMeta if available, otherwise from DB)
    let learnerProfile = sessionMeta.learnerProfile ?? null;
    if (!learnerProfile) {
      learnerProfile = await loadLearnerProfile(sessionMeta.userId);
    }

    // Build context for teaching engine
    const contextMessage = buildContextMessage({
      textEvaluation,
      pronunciationEvaluation,
      agenda,
      conversationHistory,
      scenarioName: sessionMeta.scenarioName,
      aiRole: sessionMeta.aiRole,
      cefrLevel: sessionMeta.cefrLevel,
      sessionPhase: sessionMeta.sessionPhase,
      roundIndex,
      asrConfidence: enrichedTranscript?.overallConfidence ?? null,
      asrMediumConfWordCount: enrichedTranscript?.mediumConfidenceWords.length ?? 0,
      learnerProfile,
    });

    const messages: LLMMessage[] = [
      { role: "system", content: TEACHING_ENGINE_SYSTEM_PROMPT },
      { role: "user", content: contextMessage },
    ];

    const response = await llm.generate(messages, {
      temperature: 0.3,
      maxTokens: 800,
      responseFormat: "json",
    });

    const strategy = parseStrategyOutput(response.content);

    console.log(`[teaching-engine] Strategy: ${strategy.strategy} (round ${roundIndex})`);
    return { teachingStrategy: strategy, pipelineError: null };
  } catch (err) {
    console.error("[teaching-engine] Error:", err);

    // Fallback: simple follow-up question
    return {
      teachingStrategy: {
        strategy: "follow_up_question",
        reasoning: "Teaching engine error, falling back to follow-up",
        teachingInstructions: ["Ask a simple follow-up question to keep the conversation going"],
        targetVocabulary: null,
        targetGrammar: null,
        correctionTarget: null,
        shouldAskFollowUp: true,
        followUpTopic: "current topic",
      },
      pipelineError: `teaching-engine: ${(err as Error).message}`,
    };
  }
}

function buildContextMessage(ctx: {
  textEvaluation: TextEvaluationResult | null;
  pronunciationEvaluation: any;
  agenda: any;
  conversationHistory: ConversationTurn[];
  scenarioName: string;
  aiRole: string;
  cefrLevel: string;
  sessionPhase: string;
  roundIndex: number;
  asrConfidence: number | null;
  asrMediumConfWordCount: number;
  learnerProfile: LearnerProfileSnapshot | null;
}): string {
  const parts: string[] = [];

  parts.push(`## Context`);
  if (ctx.scenarioName) {
    parts.push(`Scenario: ${ctx.scenarioName}`);
    parts.push(`AI Role: ${ctx.aiRole}`);
  }
  parts.push(`CEFR Level: ${ctx.cefrLevel}`);
  parts.push(`Session Phase: ${ctx.sessionPhase}`);
  parts.push(`Round: ${ctx.roundIndex}`);

  // Learner profile context
  if (ctx.learnerProfile) {
    const lp = ctx.learnerProfile;
    parts.push(`\n## Learner Profile`);
    parts.push(`Total sessions: ${lp.totalSessions}${lp.isNewUser ? " (NEW USER — prioritize encouragement and confidence-building)" : ""}`);
    parts.push(`Sub-scores: vocab=${lp.subScores.vocabulary}, grammar=${lp.subScores.grammar}, pronunciation=${lp.subScores.pronunciation}, fluency=${lp.subScores.fluency}`);
    if (lp.knownVocabSample.length > 0) {
      parts.push(`Known vocabulary (sample): ${lp.knownVocabSample.join(", ")}`);
    }
    if (lp.grammarWeaknessList.length > 0) {
      const weaknesses = lp.grammarWeaknessList.slice(0, 5).map(w => `${w.point}(err=${w.errorRate.toFixed(2)})`).join(", ");
      parts.push(`Grammar weaknesses (high error rate): ${weaknesses}`);
    }
  }

  // ASR quality context — when confidence is low, prefer follow_up_question over error_correction
  if (ctx.asrConfidence !== null) {
    parts.push(`\n## ASR Quality`);
    parts.push(`Overall Confidence: ${ctx.asrConfidence.toFixed(2)}`);
    if (ctx.asrMediumConfWordCount > 0) {
      parts.push(`Medium-confidence words (may be ASR errors): ${ctx.asrMediumConfWordCount}`);
    }
    if (ctx.asrConfidence < 0.5) {
      parts.push(`⚠️ LOW ASR QUALITY: The speech-to-text confidence is below 0.5. Prefer "follow_up_question" over "active_correction" — errors flagged by the text evaluator may be ASR misrecognitions, not user mistakes.`);
    }
  }

  if (ctx.textEvaluation?.errors.length) {
    parts.push(`\n## Text Evaluation Results`);
    parts.push(`Found ${ctx.textEvaluation.errors.length} error(s):`);
    for (const err of ctx.textEvaluation.errors) {
      parts.push(`- [${err.type}] "${err.original}" → "${err.correction}" (${err.explanation_zh})`);
    }
  } else {
    parts.push(`\n## Text Evaluation: No errors found`);
  }

  if (ctx.pronunciationEvaluation?.scores) {
    const s = ctx.pronunciationEvaluation.scores;
    parts.push(`\n## Pronunciation Scores`);
    parts.push(`Overall: ${s.overall}, Accuracy: ${s.accuracy}, Fluency: ${s.fluency}, Prosody: ${s.prosody}`);
  }

  if (ctx.agenda) {
    parts.push(`\n## Current Agenda`);
    parts.push(`Phase: ${ctx.agenda.currentPhase} (progress: ${ctx.agenda.phaseProgress})`);
    parts.push(`Active Focus: ${JSON.stringify(ctx.agenda.activeFocus)}`);
    parts.push(`Fatigue: ${ctx.agenda.fatigueIndicator}`);
    parts.push(`Difficulty Delta: ${ctx.agenda.decisions?.difficultyDelta ?? 0}`);
  }

  // Last 5 conversation turns
  const recentHistory = ctx.conversationHistory.slice(-5);
  if (recentHistory.length > 0) {
    parts.push(`\n## Recent Conversation`);
    for (const turn of recentHistory) {
      parts.push(`${turn.role}: ${turn.text}`);
    }
  }

  return parts.join("\n");
}

/**
 * Load learner profile from DB and convert to a lean snapshot.
 * Only called when SessionMeta doesn't already carry the profile.
 */
async function loadLearnerProfile(userId: number): Promise<LearnerProfileSnapshot | null> {
  try {
    const rows = await db
      .select()
      .from(learnerProfiles)
      .where(eq(learnerProfiles.userId, userId))
      .limit(1);

    if (rows.length === 0) return null;

    const p = rows[0];
    const vocab = (p.vocabMastery || {}) as Record<string, { status?: string; lastReviewed?: string }>;
    const grammar = (p.grammarWeakness || {}) as Record<string, { errorRate?: number }>;
    const subs = (p.cefrSubScores || {}) as Record<string, number>;
    const stats = (p.stats || {}) as Record<string, number>;

    const knownVocabSample = Object.entries(vocab)
      .filter(([_, v]) => v.status === "familiar" || v.status === "mastered")
      .sort((a, b) => (b[1].lastReviewed || "").localeCompare(a[1].lastReviewed || ""))
      .slice(0, 10)
      .map(([word]) => word);

    const grammarWeaknessList = Object.entries(grammar)
      .filter(([_, v]) => (v.errorRate || 0) > 0.3)
      .sort((a, b) => (b[1].errorRate || 0) - (a[1].errorRate || 0))
      .map(([point, v]) => ({ point, errorRate: v.errorRate || 0 }));

    const totalSessions = stats.totalSessions || 0;

    return {
      cefrLevel: (p.cefrLevel as string) || "B1",
      subScores: {
        vocabulary: subs.vocabulary || 0,
        grammar: subs.grammar || 0,
        pronunciation: subs.pronunciation || 0,
        fluency: subs.fluency || 0,
      },
      knownVocabSample,
      grammarWeaknessList,
      totalSessions,
      isNewUser: totalSessions < 3,
    };
  } catch (err) {
    console.error("[teaching-engine] Failed to load learner profile:", err);
    return null; // graceful degradation
  }
}

function parseStrategyOutput(content: string): TeachingEngineOutput {
  try {
    const cleaned = content.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    return {
      strategy: parsed.strategy || "follow_up_question",
      reasoning: parsed.reasoning || "",
      teachingInstructions: Array.isArray(parsed.teachingInstructions) ? parsed.teachingInstructions : [],
      targetVocabulary: parsed.targetVocabulary || null,
      targetGrammar: parsed.targetGrammar || null,
      correctionTarget: parsed.correctionTarget || null,
      shouldAskFollowUp: parsed.shouldAskFollowUp ?? true,
      followUpTopic: parsed.followUpTopic || null,
    };
  } catch {
    console.error("[teaching-engine] Failed to parse strategy:", content.slice(0, 200));
    return {
      strategy: "follow_up_question",
      reasoning: "Failed to parse strategy output",
      teachingInstructions: ["Ask a natural follow-up question"],
      targetVocabulary: null,
      targetGrammar: null,
      correctionTarget: null,
      shouldAskFollowUp: true,
      followUpTopic: null,
    };
  }
}
