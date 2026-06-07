import { randomUUID } from "node:crypto";
import type { TraceRecord, TraceStep, SessionMeta } from "../types";
import { getPendingSteps, finalizeTraceRun } from "./trace-middleware";
import { createTraceWriter } from "./trace-writer";

/**
 * Aggregate pending node-level steps into a Turn-level TraceRecord.
 * Call this at the end of each conversation turn.
 */
export function aggregateTurnRecord(
  runId: string,
  sessionMeta: SessionMeta,
  extraData?: {
    userInput?: string;
    aiResponse?: string;
    grammarErrors?: unknown[];
    guardResult?: string;
  }
): TraceRecord {
  const steps = getPendingSteps();
  const now = new Date().toISOString();

  const record: TraceRecord = {
    trace_id: randomUUID(),
    run_id: runId,
    level: "turn",
    session_meta: sessionMeta,
    steps,
    started_at: steps.length > 0 ? steps[0].timestamp : now,
    ended_at: steps.length > 0 ? steps[steps.length - 1].timestamp : now,
  };

  // Write the turn record
  const writer = createTraceWriter(runId);
  writer.writeRecord(record);
  writer.close();

  return record;
}

/**
 * Aggregate multiple turn records into a Session-level TraceRecord.
 * Call this when the session ends (DELETE /api/conversation).
 */
export function aggregateSessionRecord(
  runId: string,
  sessionMeta: SessionMeta,
  turnRecords: TraceRecord[],
  extraData?: {
    conversationHistory?: unknown[];
    profileUpdates?: Record<string, unknown>;
  }
): TraceRecord {
  const allSteps: TraceStep[] = [];
  for (const turn of turnRecords) {
    allSteps.push(...turn.steps);
  }

  const now = new Date().toISOString();

  const record: TraceRecord = {
    trace_id: randomUUID(),
    run_id: runId,
    level: "session",
    session_meta: sessionMeta,
    steps: allSteps,
    started_at: turnRecords.length > 0 ? turnRecords[0].started_at : now,
    ended_at: turnRecords.length > 0 ? turnRecords[turnRecords.length - 1].ended_at : now,
  };

  // Write the session record
  const writer = createTraceWriter(runId);
  writer.writeRecord(record);
  writer.close();

  return record;
}
