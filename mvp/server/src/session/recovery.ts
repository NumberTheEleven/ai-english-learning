/**
 * Breakpoint Recovery
 * Restores session state after WebSocket disconnect/reconnect
 */

import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { sessions, learnerProfiles } from "../db/schema.js";
import { agendaService } from "../agenda/agenda-service.js";
import { getCheckpointer } from "../agents/checkpointer.js";
import type { SessionMeta, AgendaSnapshot } from "../agents/state.js";

export interface RecoveryResult {
  sessionId: number;
  sessionMeta: SessionMeta;
  agenda: AgendaSnapshot;
  conversationHistory: any[];
  recovered: boolean;
}

/**
 * Recover session after WebSocket reconnect
 * 1. Load session from DB
 * 2. Restore LangGraph state from PG Checkpointer
 * 3. Restore Teaching Agenda from Redis
 * 4. Return combined state for pipeline resumption
 */
export async function recoverSession(sessionId: number): Promise<RecoveryResult | null> {
  console.log(`[recovery] Attempting to recover session ${sessionId}`);

  // 1. Load session record
  const [session] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .limit(1);

  if (!session) {
    console.log(`[recovery] Session ${sessionId} not found`);
    return null;
  }

  // Check session is still active
  if (session.phase === "report" || session.endedAt) {
    console.log(`[recovery] Session ${sessionId} already ended`);
    return null;
  }

  // 2. Restore LangGraph state from checkpointer
  let conversationHistory: any[] = [];
  const checkpointer = getCheckpointer();
  if (checkpointer) {
    try {
      const threadId = `session-${sessionId}`;
      const graphState = await checkpointer.get({ configurable: { thread_id: threadId } });
      if (graphState?.values) {
        conversationHistory = graphState.values.conversationHistory || [];
        console.log(`[recovery] Restored ${conversationHistory.length} turns from checkpointer`);
      }
    } catch (err) {
      console.warn(`[recovery] Could not restore graph state: ${(err as Error).message}`);
    }
  }

  // 3. Restore Teaching Agenda from Redis
  const agendaData = await agendaService.getAgenda(sessionId);
  if (!agendaData) {
    console.warn(`[recovery] No agenda found for session ${sessionId}, creating fresh`);
  }

  const agenda: AgendaSnapshot = agendaData ? {
    currentPhase: agendaData.currentPhase,
    phaseProgress: agendaData.phaseProgress,
    activeFocus: {
      vocabulary: agendaData.activeFocus?.vocabulary || [],
      grammarPoint: agendaData.activeFocus?.grammarPoint || null,
    },
    fatigueIndicator: agendaData.userSnapshot?.fatigueIndicator || 0,
    decisions: {
      difficultyDelta: agendaData.decisions?.difficultyDelta || 0,
      shouldWrapup: agendaData.decisions?.shouldWrapup || false,
    },
    ledger: {
      coveredVocabulary: agendaData.ledger?.coveredVocabulary || [],
      coveredGrammar: agendaData.ledger?.coveredGrammar || [],
    },
  } : {
    currentPhase: session.phase,
    phaseProgress: 0,
    activeFocus: { vocabulary: [], grammarPoint: null },
    fatigueIndicator: 0,
    decisions: { difficultyDelta: 0, shouldWrapup: false },
    ledger: { coveredVocabulary: [], coveredGrammar: [] },
  };

  // 4. Build session meta
  const sessionMeta: SessionMeta = {
    sessionId,
    userId: session.userId,
    scenarioId: session.scenarioId,
    cefrLevel: session.cefrLevel || "B1",
    sessionPhase: session.phase as any,
    startedAt: session.startedAt.getTime(),
  };

  console.log(`[recovery] Session ${sessionId} recovered: phase=${sessionMeta.sessionPhase}, turns=${conversationHistory.length}`);

  return {
    sessionId,
    sessionMeta,
    agenda,
    conversationHistory,
    recovered: true,
  };
}
