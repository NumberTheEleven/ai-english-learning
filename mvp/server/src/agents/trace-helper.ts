/**
 * Trace Helper — captures node-level input/output for visualization
 */

import { MainLineState, StateUpdate, NodeTrace } from "./state.js";

/**
 * Wrap a node function with trace recording.
 * Captures timing, input snapshot, and output snapshot.
 */
export function withTrace(
  nodeName: string,
  inputKeys: string[],
  outputKeys: string[],
  fn: (state: MainLineState) => StateUpdate | Promise<StateUpdate>,
): (state: MainLineState) => Promise<StateUpdate> {
  return async (state: MainLineState): Promise<StateUpdate> => {
    const startTime = Date.now();

    // Snapshot relevant input fields
    const input: Record<string, any> = {};
    for (const key of inputKeys) {
      input[key] = (state as any)[key];
    }

    // Execute the node
    const update = await fn(state);

    const endTime = Date.now();

    // Snapshot relevant output fields
    const output: Record<string, any> = {};
    for (const key of outputKeys) {
      output[key] = (update as any)[key];
    }

    const traceEntry: NodeTrace = {
      node: nodeName,
      startTime,
      endTime,
      durationMs: endTime - startTime,
      input,
      output,
    };

    // Append trace to state update
    return {
      ...update,
      trace: [traceEntry],
    };
  };
}
