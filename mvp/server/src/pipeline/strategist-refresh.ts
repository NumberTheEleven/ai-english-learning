/**
 * Strategist Refresh — L2 async Teaching Agenda update
 *
 * Triggered every 3-5 turns (when ≥3 new errors accumulated since last refresh
 * or topic change detected). Calls the Teaching Strategist LLM asynchronously
 * to refresh the Redis Teaching Agenda.
 *
 * Fire-and-forget: does NOT block the critical path.
 */

import { getProviderFactory } from "../adapters/factory.js";
import type { LLMMessage } from "../adapters/types.js";
import { TEACHING_STRATEGIST_SYSTEM_PROMPT } from "../prompts/teaching-strategist.system.js";
import { agendaService } from "../agenda/agenda-service.js";
import type { ErrorSnapshot } from "./error-recorder.js";

export interface StrategistContext {
  sessionId: number;
  userId: number;
  cefrLevel: string;
  scenarioId: string;
  currentPhase: string;
  roundIndex: number;
  recentErrors: ErrorSnapshot[];
  fatigueIndicator: number;
  topicCoverage: { vocabulary: string[]; grammar: string[] };
}

let lastRefreshRound = 0;
let errorsSinceLastRefresh = 0;

/**
 * Check if an L2 agenda refresh should trigger.
 * Returns true when ≥3 new errors accumulated since last refresh.
 */
export function shouldRefresh(errors: ErrorSnapshot, currentRound: number): boolean {
  const hasNewErrors =
    errors.grammarErrors.length > 0 ||
    errors.phonemeErrors.length > 0 ||
    errors.sceneIssues.length > 0;

  if (hasNewErrors) {
    errorsSinceLastRefresh++;
  }

  const roundsSinceRefresh = currentRound - lastRefreshRound;
  if (errorsSinceLastRefresh >= 3 || roundsSinceRefresh >= 5) {
    return true;
  }
  return false;
}

/**
 * Reset the refresh counter (called after a successful refresh).
 */
export function resetRefreshCounter(currentRound: number): void {
  lastRefreshRound = currentRound;
  errorsSinceLastRefresh = 0;
}

/**
 * Execute an async Teaching Strategist LLM call to refresh the agenda.
 *
 * @param context — current session context for the strategist
 * @param agendaService — Redis agenda service for writing updated agenda
 */
export async function refreshAgenda(context: StrategistContext): Promise<void> {
  try {
    const factory = getProviderFactory();
    const llm = factory.getLLM("teaching-strategist");

    // Build context summary from recent errors
    const errorSummary = buildErrorSummary(context.recentErrors);

    const userMessage = [
      `Session ID: ${context.sessionId}`,
      `User ID: ${context.userId}`,
      `CEFR Level: ${context.cefrLevel}`,
      `Scenario: ${context.scenarioId}`,
      `Current Phase: ${context.currentPhase}`,
      `Round: ${context.roundIndex}`,
      `Fatigue: ${context.fatigueIndicator.toFixed(2)}`,
      ``,
      `## Recent Error Summary`,
      errorSummary,
      ``,
      `## Topic Coverage`,
      `Vocabulary covered: ${context.topicCoverage.vocabulary.join(", ") || "(none)"}`,
      `Grammar covered: ${context.topicCoverage.grammar.join(", ") || "(none)"}`,
      ``,
      `Update the Teaching Agenda with:`,
      `- activeFocus for next rounds (vocabulary + grammar to target)`,
      `- difficultyDelta (-2 to +2)`,
      `- shouldWrapup (true if session should end soon)`,
      `- fatigueIndicator update`,
    ].join("\n");

    const messages: LLMMessage[] = [
      { role: "system", content: TEACHING_STRATEGIST_SYSTEM_PROMPT },
      { role: "user", content: userMessage },
    ];

    const response = await llm.generate(messages, {
      temperature: 0.3,
      maxTokens: 500,
      responseFormat: "json",
    });

    const parsed = parseStrategistResponse(response.content);
    if (!parsed) {
      console.warn("[strategist-refresh] Failed to parse LLM response, keeping current agenda");
      return;
    }

    // Update Redis agenda via existing service
    await agendaService.patchAgenda(context.sessionId, {
      currentPhase: parsed.currentPhase || context.currentPhase,
      phaseProgress: parsed.phaseProgress ?? 0,
      activeFocus: {
        vocabulary: parsed.activeFocus?.vocabulary || [],
        grammarPoint: parsed.activeFocus?.grammarPoint || null,
        functionGoal: parsed.activeFocus?.functionGoal || null,
      },
      userSnapshot: {
        recentPronunciationAvg: 0,
        recentErrorDensity: 0,
        engagement: 0.5,
        fatigueIndicator: parsed.fatigueIndicator ?? context.fatigueIndicator,
      },
      decisions: {
        difficultyDelta: parsed.decisions?.difficultyDelta ?? 0,
        correctionFrequency: "medium" as const,
        shouldWrapup: parsed.decisions?.shouldWrapup ?? false,
        nextPhaseTransition: null,
      },
      ledger: {
        coveredVocabulary: parsed.ledger?.coveredVocabulary || [],
        coveredGrammar: parsed.ledger?.coveredGrammar || [],
        userErrorsByType: {},
        userStrengths: [],
        pendingTopics: [],
      },
    });
    console.log(`[strategist-refresh] Agenda updated for session ${context.sessionId} (round ${context.roundIndex})`);
  } catch (err) {
    console.error("[strategist-refresh] Failed:", err);
  }
}

function buildErrorSummary(errors: ErrorSnapshot[]): string {
  if (errors.length === 0) return "(no recent errors)";

  const lines: string[] = [];
  for (const e of errors) {
    for (const g of e.grammarErrors) {
      lines.push(`- Grammar: ${g.type} — "${g.original}" → "${g.correction}"`);
    }
    for (const p of e.phonemeErrors) {
      lines.push(`- Phoneme: /${p.phoneme}/ (confidence: ${p.confidence.toFixed(2)})`);
    }
    for (const s of e.sceneIssues) {
      lines.push(`- Scene: ${s.type} (${s.severity})`);
    }
  }

  return lines.join("\n") || "(no recent errors)";
}

function parseStrategistResponse(content: string): any | null {
  try {
    return JSON.parse(content.replace(/```json?\n?/g, "").replace(/```/g, "").trim());
  } catch {
    return null;
  }
}
