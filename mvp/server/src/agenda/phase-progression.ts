/**
 * Phase Progression — automatic phase transition logic for teaching sessions.
 *
 * Rules:
 *   warmup  → core     : after 2-3 rounds of low-pressure conversation
 *   core    → wrapup   : topic covered OR session >15 min OR fatigue >0.7 OR agenda exhausted
 *   wrapup  → (end)    : handled externally by session teardown
 */

import type { TeachingAgenda } from "./types.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SessionPhase = "warmup" | "core" | "wrapup";

export interface PhaseTransitionResult {
  shouldTransition: boolean;
  newPhase: SessionPhase;
  reason: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Minimum rounds to stay in warmup before considering transition */
const WARMUP_MIN_ROUNDS = 2;
/** Maximum rounds allowed in warmup */
const WARMUP_MAX_ROUNDS = 3;
/** Session duration threshold (ms) — 15 minutes */
const SESSION_DURATION_LIMIT_MS = 15 * 60 * 1000;
/** Fatigue threshold that triggers wrapup */
const FATIGUE_THRESHOLD = 0.7;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Normalise the free-form `currentPhase` string stored in TeachingAgenda
 * into one of the three canonical SessionPhase values.
 *
 * Examples: "core-1" → "core", "core-2" → "core", "warmup" → "warmup"
 */
export function normalizePhase(raw: string): SessionPhase {
  if (raw === "warmup") return "warmup";
  if (raw === "wrapup") return "wrapup";
  // Anything else (core, core-1, core-2, meeting, airport, …) is treated as core
  return "core";
}

/**
 * Determine whether all planned agenda items have been addressed.
 *
 * We compare the union of covered vocabulary/grammar (from the ledger) against
 * the pending topics list.  When pendingTopics is empty AND the ledger shows
 * meaningful coverage we consider the agenda exhausted.
 */
function isAgendaExhausted(agenda: TeachingAgenda): boolean {
  const { ledger } = agenda;
  const hasCoverage =
    ledger.coveredVocabulary.length > 0 || ledger.coveredGrammar.length > 0;
  const nothingPending = ledger.pendingTopics.length === 0;
  return hasCoverage && nothingPending;
}

/**
 * Check whether the current phase has been progressed through sufficiently.
 * Uses `phaseProgress` (0–1) as the primary signal.
 */
function isTopicCovered(agenda: TeachingAgenda): boolean {
  return agenda.phaseProgress >= 1.0;
}

// ---------------------------------------------------------------------------
// Core evaluation
// ---------------------------------------------------------------------------

/**
 * Evaluate whether the session should transition to a new phase.
 *
 * @param agenda          Current TeachingAgenda from Redis
 * @param roundIndex      The round that was *just completed* (0-based)
 * @param sessionDurationMs  Wall-clock duration since session start
 * @returns PhaseTransitionResult — `shouldTransition` is false when no change needed
 */
export function evaluatePhaseTransition(
  agenda: TeachingAgenda,
  roundIndex: number,
  sessionDurationMs: number,
): PhaseTransitionResult {
  const current = normalizePhase(agenda.currentPhase);
  const roundsInPhase = agenda.roundsInCurrentPhase;

  // ---- warmup → core -------------------------------------------------------
  if (current === "warmup") {
    if (roundsInPhase >= WARMUP_MIN_ROUNDS) {
      return {
        shouldTransition: true,
        newPhase: "core",
        reason:
          roundsInPhase >= WARMUP_MAX_ROUNDS
            ? `Warmup reached max rounds (${WARMUP_MAX_ROUNDS}), advancing to core`
            : `Warmup complete after ${roundsInPhase} rounds, advancing to core`,
      };
    }
    return {
      shouldTransition: false,
      newPhase: "warmup",
      reason: `Warmup in progress (${roundsInPhase}/${WARMUP_MIN_ROUNDS} min rounds)`,
    };
  }

  // ---- core → wrapup -------------------------------------------------------
  if (current === "core") {
    // 1. Agenda exhausted — all items covered, nothing pending
    if (isAgendaExhausted(agenda)) {
      return {
        shouldTransition: true,
        newPhase: "wrapup",
        reason: "All agenda items covered, transitioning to wrapup",
      };
    }

    // 2. Topic / phase fully covered
    if (isTopicCovered(agenda)) {
      return {
        shouldTransition: true,
        newPhase: "wrapup",
        reason: "Current phase topic fully covered (phaseProgress >= 1.0)",
      };
    }

    // 3. Session duration exceeded
    if (sessionDurationMs >= SESSION_DURATION_LIMIT_MS) {
      return {
        shouldTransition: true,
        newPhase: "wrapup",
        reason: `Session duration ${Math.round(sessionDurationMs / 60_000)} min exceeds ${SESSION_DURATION_LIMIT_MS / 60_000} min limit`,
      };
    }

    // 4. User fatigue
    if (agenda.userSnapshot.fatigueIndicator >= FATIGUE_THRESHOLD) {
      return {
        shouldTransition: true,
        newPhase: "wrapup",
        reason: `User fatigue indicator ${agenda.userSnapshot.fatigueIndicator.toFixed(2)} >= ${FATIGUE_THRESHOLD}`,
      };
    }

    // 5. Explicit wrapup flag (set by Teaching Strategist)
    if (agenda.decisions.shouldWrapup) {
      return {
        shouldTransition: true,
        newPhase: "wrapup",
        reason: "Teaching Strategist flagged shouldWrapup",
      };
    }

    return {
      shouldTransition: false,
      newPhase: "core",
      reason: `Core phase in progress (round ${roundsInPhase}, progress ${(agenda.phaseProgress * 100).toFixed(0)}%)`,
    };
  }

  // ---- wrapup → (stay) -----------------------------------------------------
  return {
    shouldTransition: false,
    newPhase: "wrapup",
    reason: "Already in wrapup phase",
  };
}

/**
 * Apply a phase transition to the agenda, resetting per-phase counters.
 * Returns a *new* agenda object (does not mutate the original).
 */
export function applyPhaseTransition(
  agenda: TeachingAgenda,
  newPhase: SessionPhase,
): TeachingAgenda {
  return {
    ...agenda,
    currentPhase: newPhase,
    phaseProgress: 0,
    roundsInCurrentPhase: 0,
    decisions: {
      ...agenda.decisions,
      shouldWrapup: newPhase === "wrapup",
      nextPhaseTransition: null,
    },
    updatedAt: Date.now(),
  };
}
