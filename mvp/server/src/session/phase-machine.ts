/**
 * Session Phase State Machine
 * Manages session lifecycle: init → warmup → core → wrapup → report
 */

import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { sessions } from "../db/schema.js";
import { evaluatePhaseTransition, type PhaseTransitionResult } from "../agenda/phase-progression.js";
import { agendaService } from "../agenda/agenda-service.js";
import type { AgendaSnapshot } from "../agents/state.js";

export type SessionPhase = "init" | "warmup" | "core" | "wrapup" | "report";

export interface PhaseContext {
  sessionId: number;
  currentPhase: SessionPhase;
  roundIndex: number;
  sessionDurationMs: number;
  agenda: AgendaSnapshot;
}

/**
 * Evaluate whether the session should transition to a new phase
 */
export async function evaluateSessionPhase(ctx: PhaseContext): Promise<PhaseTransitionResult | null> {
  const { sessionId, currentPhase, roundIndex, sessionDurationMs, agenda } = ctx;

  // Map session phase to agenda phase for evaluation
  const agendaForEval = {
    ...agenda,
    currentPhase,
    phaseProgress: agenda.phaseProgress,
  } as any;

  const result = evaluatePhaseTransition(agendaForEval, roundIndex, sessionDurationMs);

  if (result.shouldTransition && result.newPhase !== currentPhase) {
    // Update session phase in DB
    await db
      .update(sessions)
      .set({ phase: result.newPhase as any })
      .where(eq(sessions.id, sessionId));

    // Update agenda in Redis
    const currentAgenda = await agendaService.getAgenda(sessionId);
    if (currentAgenda) {
      await agendaService.patchAgenda(sessionId, {
        currentPhase: result.newPhase,
        phaseProgress: 0,
      });
    }

    console.log(`[phase-machine] Session ${sessionId}: ${currentPhase} → ${result.newPhase} (${result.reason})`);
    return result;
  }

  return null;
}

/**
 * Get the current session phase from DB
 */
export async function getSessionPhase(sessionId: number): Promise<SessionPhase> {
  const [session] = await db
    .select({ phase: sessions.phase })
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .limit(1);

  return (session?.phase as SessionPhase) || "init";
}

/**
 * Check if session is in an active teaching phase
 */
export function isTeachingPhase(phase: SessionPhase): boolean {
  return phase === "warmup" || phase === "core" || phase === "wrapup";
}

/**
 * Check if session has ended
 */
export function isSessionEnded(phase: SessionPhase): boolean {
  return phase === "report";
}
