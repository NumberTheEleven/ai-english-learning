import fs from "node:fs";
import path from "node:path";
import type { TraceRecord, TraceStep } from "../types";
import { getConfig } from "../config";

export interface TraceWriter {
  /** Appends a single step as one JSONL line. */
  appendStep(step: TraceStep): void;
  /** Writes a complete TraceRecord as one JSONL line. */
  writeRecord(record: TraceRecord): void;
  /** Marks the writer as closed. Further writes are silently ignored. */
  close(): void;
}

/**
 * Creates a JSONL append-writer for the given run.
 *
 * File path: `{tracesDir}/bench-{runId}.jsonl`
 * Uses `fs.appendFileSync` for simplicity — no open file handles to manage.
 * All write failures are logged as warnings but never thrown.
 */
export function createTraceWriter(
  runId: string,
  config?: { tracesDir?: string }
): TraceWriter {
  const tracesDir = config?.tracesDir ?? getConfig().tracesDir;
  const filePath = path.join(tracesDir, `bench-${runId}.jsonl`);

  // Ensure the traces directory exists
  try {
    fs.mkdirSync(tracesDir, { recursive: true });
  } catch (err) {
    console.warn(`[trace-writer] Failed to create tracesDir "${tracesDir}":`, err);
  }

  let closed = false;

  function writeLine(obj: unknown): void {
    if (closed) {
      console.warn(`[trace-writer] Write after close for run "${runId}" — skipped.`);
      return;
    }
    try {
      fs.appendFileSync(filePath, JSON.stringify(obj) + "\n", "utf8");
    } catch (err) {
      console.warn(`[trace-writer] Failed to write to "${filePath}":`, err);
    }
  }

  return {
    appendStep(step: TraceStep): void {
      writeLine(step);
    },

    writeRecord(record: TraceRecord): void {
      writeLine(record);
    },

    close(): void {
      closed = true;
      // With appendFileSync there is no persistent file descriptor to close.
      // This flag prevents further writes and signals intent.
    },
  };
}
