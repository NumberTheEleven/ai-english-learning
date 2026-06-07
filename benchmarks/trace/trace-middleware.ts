import { createTraceWriter } from "./trace-writer";
import type { TraceStep } from "../types";
import { getConfig } from "../config";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyNodeFn = (...args: any[]) => Promise<any>;

/**
 * Shared trace writer for the current benchmark run.
 * Set via `initTraceRun()` before graph execution.
 */
let activeRunId: string | null = null;
let activeWriter: ReturnType<typeof createTraceWriter> | null = null;
let pendingSteps: TraceStep[] = [];

/**
 * Initialize a trace run — call before graph.invoke().
 */
export function initTraceRun(runId: string): void {
  activeRunId = runId;
  activeWriter = createTraceWriter(runId);
  pendingSteps = [];
}

/**
 * Get all steps collected in the current run.
 */
export function getPendingSteps(): TraceStep[] {
  return [...pendingSteps];
}

/**
 * Flush and close the active trace writer.
 */
export function finalizeTraceRun(): void {
  if (activeWriter) {
    activeWriter.close();
    activeWriter = null;
  }
  activeRunId = null;
  pendingSteps = [];
}

/**
 * Check if tracing is enabled.
 */
function isTraceEnabled(): boolean {
  const config = getConfig();
  return config.traceEnabled || activeRunId !== null;
}

/**
 * Deep clone a value safely (handles undefined, circular refs via JSON).
 */
function safeClone<T>(value: T): T {
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return value;
  }
}

/**
 * Higher-order function that wraps a LangGraph node with trace recording.
 *
 * When TRACE_ENABLED=false and no active run, passes through with zero overhead.
 * When enabled, records input/output snapshots and duration.
 * Write failures are silently degraded — never affect node execution.
 */
export function withTrace<T extends AnyNodeFn>(nodeName: string, nodeFn: T): T {
  const wrapped = async (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    state: any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    config?: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ): Promise<any> => {
    if (!isTraceEnabled()) {
      return nodeFn(state, config);
    }

    const startTime = performance.now();
    const inputSnapshot = safeClone(state);

    try {
      const result = await nodeFn(state, config);
      const duration = performance.now() - startTime;
      const outputSnapshot = safeClone(result);

      const step: TraceStep = {
        node_name: nodeName,
        input_snapshot: inputSnapshot,
        output_snapshot: outputSnapshot,
        duration_ms: Math.round(duration * 100) / 100,
        timestamp: new Date().toISOString(),
      };

      // Record step
      pendingSteps.push(step);

      if (activeWriter) {
        try {
          activeWriter.appendStep(step);
        } catch (writeErr) {
          console.warn(`[Trace] Failed to write step for ${nodeName}:`, writeErr);
        }
      }

      return result;
    } catch (nodeErr) {
      // Re-throw the node error — trace is secondary
      throw nodeErr;
    }
  };

  return wrapped as T;
}
