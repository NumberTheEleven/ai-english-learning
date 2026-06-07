/**
 * Wrapup Trigger Conditions
 * Determines when the session should enter wrapup phase
 */

import type { AgendaSnapshot, ConversationTurn, PronunciationScores } from "../agents/state.js";

export interface WrapupContext {
  agenda: AgendaSnapshot;
  conversationHistory: ConversationTurn[];
  sessionDurationMs: number;
  recentPronunciationScores: PronunciationScores[];
  roundIndex: number;
}

export interface WrapupDecision {
  shouldWrapup: boolean;
  reasons: string[];
  confidence: number;
}

/** Wrapup thresholds */
const THRESHOLDS = {
  MAX_SESSION_DURATION_MS: 20 * 60 * 1000,  // 20 minutes
  MIN_SESSION_DURATION_MS: 10 * 60 * 1000,  // 10 minutes minimum
  FATIGUE_THRESHOLD: 0.7,
  COVERAGE_THRESHOLD: 0.8,
  MIN_ROUNDS: 8,
};

/**
 * Evaluate whether session should enter wrapup
 */
export function evaluateWrapup(ctx: WrapupContext): WrapupDecision {
  const reasons: string[] = [];

  // 1. Agenda topics sufficiently covered
  const totalTopics = ctx.agenda.ledger.coveredVocabulary.length +
                      ctx.agenda.ledger.coveredGrammar.length;
  if (ctx.agenda.phaseProgress >= THRESHOLDS.COVERAGE_THRESHOLD && totalTopics > 3) {
    reasons.push(`Topic coverage ${(ctx.agenda.phaseProgress * 100).toFixed(0)}%`);
  }

  // 2. Session duration exceeds max
  if (ctx.sessionDurationMs >= THRESHOLDS.MAX_SESSION_DURATION_MS) {
    reasons.push(`Session duration ${(ctx.sessionDurationMs / 60000).toFixed(0)} min`);
  }

  // 3. Sustained fatigue
  if (ctx.agenda.fatigueIndicator >= THRESHOLDS.FATIGUE_THRESHOLD) {
    reasons.push(`Fatigue indicator ${(ctx.agenda.fatigueIndicator * 100).toFixed(0)}%`);
  }

  // 4. Strategist recommended wrapup
  if (ctx.agenda.decisions.shouldWrapup) {
    reasons.push("Strategist recommended wrapup");
  }

  // 5. Agenda items exhausted (no pending topics)
  if (ctx.agenda.phaseProgress >= 1.0) {
    reasons.push("Agenda items exhausted");
  }

  // Must meet minimum session duration AND minimum rounds
  const meetsMinimum = ctx.sessionDurationMs >= THRESHOLDS.MIN_SESSION_DURATION_MS &&
                       ctx.roundIndex >= THRESHOLDS.MIN_ROUNDS;

  const shouldWrapup = reasons.length > 0 && meetsMinimum;
  const confidence = Math.min(reasons.length / 3, 1.0);

  return { shouldWrapup, reasons, confidence };
}
