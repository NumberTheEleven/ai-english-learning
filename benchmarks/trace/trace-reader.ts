import fs from "node:fs";
import path from "node:path";
import type { TraceRecord, TraceStep } from "../types";
import { getConfig } from "../config";

/** Prefix and suffix used to derive run-id from trace filenames. */
const FILE_PREFIX = "bench-";
const FILE_SUFFIX = ".jsonl";

/**
 * Reads all TraceRecords from a specific run's JSONL file.
 * Empty or malformed lines are silently skipped.
 */
export function readTraces(
  runId: string,
  config?: { tracesDir?: string }
): TraceRecord[] {
  const tracesDir = config?.tracesDir ?? getConfig().tracesDir;
  const filePath = path.join(tracesDir, `bench-${runId}.jsonl`);

  if (!fs.existsSync(filePath)) {
    return [];
  }

  const content = fs.readFileSync(filePath, "utf8");
  const records: TraceRecord[] = [];

  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      records.push(JSON.parse(trimmed) as TraceRecord);
    } catch {
      // skip invalid JSON lines
    }
  }

  return records;
}

/**
 * Extracts all steps belonging to a given node across multiple records.
 */
export function filterByNode(
  records: TraceRecord[],
  nodeName: string
): TraceStep[] {
  const steps: TraceStep[] = [];
  for (const record of records) {
    if (!Array.isArray(record.steps)) continue;
    for (const step of record.steps) {
      if (step.node_name === nodeName) {
        steps.push(step);
      }
    }
  }
  return steps;
}

/**
 * Returns the run-id of the most recently modified trace file,
 * or `null` if no trace files exist.
 */
export function getLatestRun(
  config?: { tracesDir?: string }
): string | null {
  const tracesDir = config?.tracesDir ?? getConfig().tracesDir;

  if (!fs.existsSync(tracesDir)) {
    return null;
  }

  const files = fs
    .readdirSync(tracesDir)
    .filter((f) => f.startsWith(FILE_PREFIX) && f.endsWith(FILE_SUFFIX));

  if (files.length === 0) return null;

  let latestFile: string | null = null;
  let latestMtime = -1;

  for (const file of files) {
    const stat = fs.statSync(path.join(tracesDir, file));
    if (stat.mtimeMs > latestMtime) {
      latestMtime = stat.mtimeMs;
      latestFile = file;
    }
  }

  if (!latestFile) return null;

  return extractRunId(latestFile);
}

/**
 * Lists all available run-ids (derived from trace filenames).
 */
export function listRuns(
  config?: { tracesDir?: string }
): string[] {
  const tracesDir = config?.tracesDir ?? getConfig().tracesDir;

  if (!fs.existsSync(tracesDir)) {
    return [];
  }

  return fs
    .readdirSync(tracesDir)
    .filter((f) => f.startsWith(FILE_PREFIX) && f.endsWith(FILE_SUFFIX))
    .map(extractRunId);
}

/** Strips the `bench-` prefix and `.jsonl` suffix to recover the run-id. */
function extractRunId(filename: string): string {
  return filename.slice(FILE_PREFIX.length, -FILE_SUFFIX.length);
}
