// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  mkdirSync,
  utimesSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  readTraces,
  filterByNode,
  getLatestRun,
  listRuns,
} from "../trace/trace-reader";
import type { TraceRecord, TraceStep } from "../types";

// ─── Fixtures ────────────────────────────────────────────────────────────

function makeStep(overrides?: Partial<TraceStep>): TraceStep {
  return {
    node_name: "grammar_check",
    input_snapshot: { text: "I goed" },
    output_snapshot: { corrected: "I went" },
    duration_ms: 30,
    timestamp: "2026-06-06T10:00:00.000Z",
    ...overrides,
  };
}

function makeRecord(overrides?: Partial<TraceRecord>): TraceRecord {
  return {
    trace_id: "trace-001",
    run_id: "run-001",
    level: "node",
    session_meta: {
      sessionId: "sess-1",
      scenario: "daily_conversation",
      cefrLevel: "B1",
      currentMode: "speaking",
    },
    steps: [makeStep()],
    started_at: "2026-06-06T10:00:00.000Z",
    ended_at: "2026-06-06T10:00:01.000Z",
    ...overrides,
  };
}

/** Helper: write JSONL lines to a bench file inside tracesDir */
function writeJsonl(tracesDir: string, runId: string, lines: string[]): void {
  const filePath = join(tracesDir, `bench-${runId}.jsonl`);
  writeFileSync(filePath, lines.join("\n") + "\n", "utf8");
}

// ─── Tests ───────────────────────────────────────────────────────────────

describe("trace-reader", () => {
  let tempDir: string;
  let tracesDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "bench-reader-"));
    tracesDir = join(tempDir, "traces");
    mkdirSync(tracesDir, { recursive: true });
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  // ── readTraces ───────────────────────────────────────────────────────

  describe("readTraces()", () => {
    it("returns parsed TraceRecord[] from a valid JSONL file", () => {
      const r1 = makeRecord({ trace_id: "t1" });
      const r2 = makeRecord({ trace_id: "t2", level: "turn" });
      writeJsonl(tracesDir, "run-a", [JSON.stringify(r1), JSON.stringify(r2)]);

      const records = readTraces("run-a", { tracesDir });
      expect(records).toHaveLength(2);
      expect(records[0].trace_id).toBe("t1");
      expect(records[1].trace_id).toBe("t2");
      expect(records[1].level).toBe("turn");
    });

    it("returns empty array when the file does not exist", () => {
      const records = readTraces("nonexistent-run", { tracesDir });
      expect(records).toEqual([]);
    });

    it("returns empty array for an empty file", () => {
      writeJsonl(tracesDir, "run-empty", [""]);
      const records = readTraces("run-empty", { tracesDir });
      expect(records).toEqual([]);
    });

    it("silently skips invalid JSON lines and parses valid ones", () => {
      const valid = makeRecord({ trace_id: "valid" });
      const lines = [
        "this is not json",
        JSON.stringify(valid),
        "{ broken json",
        "",
        "   ",
        "also not json!!!",
      ];
      writeJsonl(tracesDir, "run-mixed", lines);

      const records = readTraces("run-mixed", { tracesDir });
      expect(records).toHaveLength(1);
      expect(records[0].trace_id).toBe("valid");
    });
  });

  // ── filterByNode ─────────────────────────────────────────────────────

  describe("filterByNode()", () => {
    it("returns only steps matching the given node_name", () => {
      const records: TraceRecord[] = [
        makeRecord({
          steps: [
            makeStep({ node_name: "grammar_check" }),
            makeStep({ node_name: "vocab_lookup" }),
            makeStep({ node_name: "grammar_check", duration_ms: 99 }),
          ],
        }),
        makeRecord({
          steps: [
            makeStep({ node_name: "grammar_check" }),
            makeStep({ node_name: "tts_synthesis" }),
          ],
        }),
      ];

      const filtered = filterByNode(records, "grammar_check");
      expect(filtered).toHaveLength(3);
      filtered.forEach((s) => expect(s.node_name).toBe("grammar_check"));
    });

    it("returns empty array when no steps match", () => {
      const records: TraceRecord[] = [
        makeRecord({ steps: [makeStep({ node_name: "grammar_check" })] }),
      ];

      const filtered = filterByNode(records, "nonexistent_node");
      expect(filtered).toEqual([]);
    });

    it("handles records with missing or empty steps array", () => {
      const records = [
        { ...makeRecord(), steps: [] },
        { ...makeRecord() } as TraceRecord, // steps present
      ];

      const filtered = filterByNode(records, "grammar_check");
      // Only the second record has steps
      expect(filtered).toHaveLength(1);
    });
  });

  // ── getLatestRun ────────────────────────────────────────────────────

  describe("getLatestRun()", () => {
    it("returns the run-id of the most recently modified trace file", () => {
      writeJsonl(tracesDir, "run-old", [JSON.stringify(makeRecord())]);
      writeJsonl(tracesDir, "run-new", [JSON.stringify(makeRecord())]);

      // Set explicit mtimes: run-old = 1 hour ago, run-new = now
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 3600_000);
      utimesSync(join(tracesDir, "bench-run-old.jsonl"), oneHourAgo, oneHourAgo);
      utimesSync(join(tracesDir, "bench-run-new.jsonl"), now, now);

      const latest = getLatestRun({ tracesDir });
      expect(latest).toBe("run-new");
    });

    it("returns null when the traces directory does not exist", () => {
      const result = getLatestRun({ tracesDir: join(tempDir, "no-such-dir") });
      expect(result).toBeNull();
    });

    it("returns null when the traces directory is empty", () => {
      const emptyDir = join(tempDir, "empty-traces");
      mkdirSync(emptyDir, { recursive: true });
      const result = getLatestRun({ tracesDir: emptyDir });
      expect(result).toBeNull();
    });

    it("ignores non-bench files in the directory", () => {
      writeFileSync(join(tracesDir, "notes.txt"), "not a trace", "utf8");
      writeFileSync(join(tracesDir, "data.csv"), "a,b,c", "utf8");

      const result = getLatestRun({ tracesDir });
      expect(result).toBeNull();
    });
  });

  // ── listRuns ────────────────────────────────────────────────────────

  describe("listRuns()", () => {
    it("returns all run-ids derived from trace filenames", () => {
      writeJsonl(tracesDir, "run-alpha", [JSON.stringify(makeRecord())]);
      writeJsonl(tracesDir, "run-beta", [JSON.stringify(makeRecord())]);
      writeJsonl(tracesDir, "run-gamma", [JSON.stringify(makeRecord())]);

      const runs = listRuns({ tracesDir });
      expect(runs).toHaveLength(3);
      expect(runs.sort()).toEqual(["run-alpha", "run-beta", "run-gamma"]);
    });

    it("returns empty array when directory does not exist", () => {
      const runs = listRuns({ tracesDir: join(tempDir, "no-dir") });
      expect(runs).toEqual([]);
    });

    it("returns empty array when directory has no bench files", () => {
      writeFileSync(join(tracesDir, "random.txt"), "hello", "utf8");
      const runs = listRuns({ tracesDir });
      expect(runs).toEqual([]);
    });

    it("ignores files that don't match the bench-*.jsonl pattern", () => {
      writeJsonl(tracesDir, "run-valid", [JSON.stringify(makeRecord())]);
      writeFileSync(join(tracesDir, "run-noExt"), "data", "utf8");
      writeFileSync(join(tracesDir, "other.jsonl"), "data", "utf8");

      const runs = listRuns({ tracesDir });
      expect(runs).toEqual(["run-valid"]);
    });
  });
});
