/**
 * Response Agent Node
 * Merged: teaching-engine + prompt-assembly + conversation-tutor
 * Single LLM call that decides strategy AND generates the natural response
 */

import { getProviderFactory } from "../../adapters/factory.js";
import { LLMMessage } from "../../adapters/types.js";
import {
  MainLineState, TeachingEngineOutput, StateUpdate,
  TextEvaluationResult, ConversationTurn, LearnerProfileSnapshot,
} from "../state.js";
import { RESPONSE_AGENT_SYSTEM_PROMPT } from "../../prompts/response-agent.system.js";
import { fluencySummary } from "../../pipeline/fluency-calculator.js";
import { db } from "../../db/index.js";
import { learnerProfiles } from "../../db/schema.js";
import { eq } from "drizzle-orm";

export async function responseAgentNode(state: MainLineState): Promise<StateUpdate> {
  const {
    textEvaluation, pronunciationEvaluation, sceneEvaluation,
    agenda, conversationHistory, sessionMeta, roundIndex,
    enrichedTranscript, transcriptText, fluencyMetrics,
    kgWeaknesses,
  } = state;

  try {
    const factory = getProviderFactory();
    const llm = factory.getLLM("response-agent");

    // Load learner profile (from SessionMeta if available, otherwise from DB)
    let learnerProfile = sessionMeta.learnerProfile ?? null;
    if (!learnerProfile) {
      learnerProfile = await loadLearnerProfile(sessionMeta.userId);
    }

    // Build context message with all evaluation results
    const contextMessage = buildContextMessage({
      textEvaluation,
      pronunciationEvaluation,
      sceneEvaluation,
      fluencyMetrics,
      agenda,
      kgWeaknesses,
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

    // Build messages: system prompt + context + conversation history
    const messages: LLMMessage[] = [
      { role: "system", content: RESPONSE_AGENT_SYSTEM_PROMPT },
      { role: "user", content: contextMessage },
    ];

    // Add recent conversation history as messages
    const recentHistory = conversationHistory.slice(-6);
    for (const turn of recentHistory) {
      messages.push({ role: turn.role, content: turn.text });
    }

    // Add current user input
    if (transcriptText) {
      messages.push({ role: "user", content: transcriptText });
    }

    const response = await llm.generate(messages, {
      temperature: 0.7,
      maxTokens: 1000,
      responseFormat: "json",
    });

    const strategy = parseResponseOutput(response.content);

    // Build state update
    const newTurns: ConversationTurn[] = [
      ...conversationHistory,
      {
        role: "user" as const,
        text: transcriptText,
        timestamp: Date.now(),
        corrections: textEvaluation?.errors || [],
        pronunciationScores: pronunciationEvaluation?.scores,
      },
      {
        role: "assistant" as const,
        text: strategy.response,
        timestamp: Date.now(),
      },
    ];

    const corrections = textEvaluation?.errors?.filter(
      () => strategy.strategy === "active_correction",
    ) || [];

    console.log(`[response-agent] Strategy: ${strategy.strategy} (round ${roundIndex})`);

    return {
      teachingStrategy: strategy,
      aiResponse: strategy.response,
      conversationHistory: newTurns.slice(-20),
      corrections,
      pipelineError: null,
    };
  } catch (err) {
    console.error("[response-agent] Error:", err);
    const fallbackResponse = "That's interesting! Tell me more about that.";
    return {
      teachingStrategy: {
        strategy: "follow_up_question",
        reasoning: "Response agent error, falling back to follow-up",
        teachingInstructions: ["Ask a simple follow-up question"],
        targetVocabulary: null,
        targetGrammar: null,
        correctionTarget: null,
        shouldAskFollowUp: true,
        followUpTopic: "current topic",
      },
      aiResponse: fallbackResponse,
      conversationHistory: [
        ...conversationHistory,
        { role: "user" as const, text: transcriptText, timestamp: Date.now() },
        { role: "assistant" as const, text: fallbackResponse, timestamp: Date.now() },
      ].slice(-20),
      corrections: [],
      pipelineError: `response-agent: ${(err as Error).message}`,
    };
  }
}

// ============================================================================
// Context Builder
// ============================================================================

function buildContextMessage(ctx: {
  textEvaluation: TextEvaluationResult | null;
  pronunciationEvaluation: any;
  sceneEvaluation: any;
  fluencyMetrics: any;
  agenda: any;
  kgWeaknesses: Array<{ nodeType: string; nodeKey: string; priority: number; halfLifeHours: number }>;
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

  parts.push("## Context");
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

  // ASR quality context
  if (ctx.asrConfidence !== null) {
    parts.push(`\n## ASR Quality`);
    parts.push(`Overall Confidence: ${ctx.asrConfidence.toFixed(2)}`);
    if (ctx.asrMediumConfWordCount > 0) {
      parts.push(`Medium-confidence words (may be ASR errors): ${ctx.asrMediumConfWordCount}`);
    }
    if (ctx.asrConfidence < 0.5) {
      parts.push(`⚠️ LOW ASR QUALITY: Prefer "follow_up_question" — errors may be ASR misrecognitions, not user mistakes.`);
    }
  }

  // Fluency metrics
  if (ctx.fluencyMetrics) {
    parts.push(`\n${fluencySummary(ctx.fluencyMetrics)}`);
  }

  // Text evaluation results
  if (ctx.textEvaluation?.errors?.length) {
    parts.push(`\n## Text Evaluation Results`);
    parts.push(`Found ${ctx.textEvaluation.errors.length} error(s):`);
    for (const err of ctx.textEvaluation.errors) {
      parts.push(`- [${err.type}] "${err.original}" → "${err.correction}" (${err.explanation_zh})`);
    }
  }

  // Scene evaluation results
  if (ctx.sceneEvaluation?.issues?.length) {
    parts.push(`\n## Scene Evaluation Results`);
    parts.push(`Score: ${ctx.sceneEvaluation.score}`);
    for (const issue of ctx.sceneEvaluation.issues) {
      parts.push(`- [${issue.type}/${issue.severity}] ${issue.description}`);
    }
    if (ctx.sceneEvaluation.suggestion) {
      parts.push(`Suggestion: ${ctx.sceneEvaluation.suggestion}`);
    }
  }

  // Pronunciation evaluation results
  if (ctx.pronunciationEvaluation?.scores) {
    const s = ctx.pronunciationEvaluation.scores;
    parts.push(`\n## Pronunciation Scores`);
    parts.push(`Overall: ${s.overall}, Accuracy: ${s.accuracy}, Fluency: ${s.fluency}, Prosody: ${s.prosody}`);
  }

  // Agenda
  if (ctx.agenda) {
    parts.push(`\n## Current Agenda`);
    parts.push(`Phase: ${ctx.agenda.currentPhase} (progress: ${ctx.agenda.phaseProgress})`);
    parts.push(`Active Focus: ${JSON.stringify(ctx.agenda.activeFocus)}`);
    parts.push(`Fatigue: ${ctx.agenda.fatigueIndicator}`);
    parts.push(`Difficulty Delta: ${ctx.agenda.decisions?.difficultyDelta ?? 0}`);
  }

  // Knowledge Graph weaknesses (priority-ordered topics to practice)
  if (ctx.kgWeaknesses?.length) {
    parts.push(`\n## Learning Priorities (from Knowledge Graph)`);
    for (const w of ctx.kgWeaknesses.slice(0, 5)) {
      parts.push(`- [${w.nodeType}] ${w.nodeKey} (priority: ${w.priority.toFixed(1)}, half-life: ${w.halfLifeHours}h)`);
    }
    parts.push(`Weave these into conversation NATURALLY during core phase. Do NOT explicitly mention them as "weaknesses" or "things to practice". Use them as implicit teaching targets — choose questions and vocabulary that create natural opportunities to practice these areas.`);
  }

  // Recent conversation
  const recentHistory = ctx.conversationHistory.slice(-5);
  if (recentHistory.length > 0) {
    parts.push(`\n## Recent Conversation`);
    for (const turn of recentHistory) {
      parts.push(`${turn.role}: ${turn.text}`);
    }
  }

  return parts.join("\n");
}

// ============================================================================
// Learner Profile Loader
// ============================================================================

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
    console.error("[response-agent] Failed to load learner profile:", err);
    return null;
  }
}

// ============================================================================
// Output Parser
// ============================================================================

interface ResponseOutput extends TeachingEngineOutput {
  response: string;
}

function parseResponseOutput(content: string): ResponseOutput {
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
      response: parsed.response || "That's interesting! Tell me more about that.",
    };
  } catch {
    console.error("[response-agent] Failed to parse output:", content.slice(0, 200));
    return {
      strategy: "follow_up_question",
      reasoning: "Failed to parse output",
      teachingInstructions: ["Ask a natural follow-up question"],
      targetVocabulary: null,
      targetGrammar: null,
      correctionTarget: null,
      shouldAskFollowUp: true,
      followUpTopic: null,
      response: "That's interesting! Tell me more about that.",
    };
  }
}
