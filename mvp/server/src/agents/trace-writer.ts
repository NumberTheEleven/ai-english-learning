/**
 * Trace Writer — listens for 'trace-complete' events from GraphRunner
 * and asynchronously persists trace data to PostgreSQL.
 *
 * Fire-and-forget: errors are logged but never thrown.
 * Does not block the pipeline response.
 */

import { db } from "../db/index.js";
import { traceRuns, traceNodes } from "../db/schema.js";
import type { GraphRunner } from "./graph-runner.js";
import type { NodeTrace } from "./state.js";

export interface TraceCompletePayload {
  sessionId: number;
  roundIndex: number;
  userText: string;
  aiResponse: string;
  totalDurationMs: number;
  trace: NodeTrace[];
  finalState: any;
}

/**
 * Initialize the trace writer for a GraphRunner instance.
 * Registers a listener that persists trace data asynchronously.
 */
export function initTraceWriter(runner: GraphRunner): void {
  runner.on("trace-complete", (payload: TraceCompletePayload) => {
    // Fire-and-forget: do not await, only log errors
    writeTrace(payload).catch((err) =>
      console.error("[trace-writer] Failed to persist trace:", err)
    );
  });
  console.log("[trace-writer] Initialized — listening for trace-complete events");
}

/**
 * Persist a single trace run + its node traces to the database.
 */
async function writeTrace(payload: TraceCompletePayload): Promise<void> {
  const startTime = Date.now();
  const snapshot = buildSnapshot(payload.finalState);

  // Insert trace_run
  const [run] = await db
    .insert(traceRuns)
    .values({
      sessionId: payload.sessionId,
      roundIndex: payload.roundIndex,
      userText: payload.userText,
      aiResponse: payload.aiResponse,
      totalDurationMs: payload.totalDurationMs,
      stateSnapshot: snapshot,
    })
    .returning();

  // Insert trace_nodes
  if (payload.trace.length > 0) {
    await db.insert(traceNodes).values(
      payload.trace.map((t) => ({
        traceRunId: run.id,
        nodeName: t.node,
        durationMs: t.durationMs,
        startTime: t.startTime,
        endTime: t.endTime,
        input: t.input,
        output: t.output,
        status: t.node === "pronunciation-evaluator"
          ? (t.output?.pronunciationEvaluation?.scores?.overall > 0 ? "ok" : "skip")
          : "ok",
      }))
    );
  }

  const writeDuration = Date.now() - startTime;
  console.log(
    `[trace-writer] Persisted round ${payload.roundIndex}: run_id=${run.id}, ${payload.trace.length} nodes (${writeDuration}ms)`
  );
}

/**
 * Build a state snapshot from the final LangGraph state.
 * Truncates large fields to keep the JSONB record manageable.
 */
function buildSnapshot(state: any): Record<string, any> {
  return {
    textEvaluation: state.textEvaluation,
    pronunciationEvaluation: state.pronunciationEvaluation,
    sceneEvaluation: state.sceneEvaluation,
    fluencyMetrics: state.fluencyMetrics,
    teachingStrategy: state.teachingStrategy,
    conversationHistory: (state.conversationHistory || []).slice(-10),
    corrections: state.corrections,
    agenda: state.agenda,
    pipelineError: state.pipelineError,
  };
}
