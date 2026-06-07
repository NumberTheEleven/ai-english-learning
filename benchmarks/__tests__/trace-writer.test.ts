// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createTraceWriter } from "../trace/trace-writer";
import type { TraceRecord, TraceStep } from "../types";

// ─── Fixtures ────────────────────────────────────────────────────────────

function makeStep(overrides?: Partial<TraceStep>): TraceStep {
  return {
    node_name: "grammar_check",
    input_snapshot: { text: "I goed to school" },
    output_snapshot: { corrected: "I went to school" },
    duration_ms: 42,
    timestamp: "2026-06-06T10:00:00.000Z",
    ...overrides,
  };
}

function makeRecord(overrides?: Partial<TraceRecord>): TraceRecord {
  return {
    trace_id: "trace-001",
    run_id: "run-abc",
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

// ─── Tests ───────────────────────────────────────────────────────────────

describe("createTraceWriter", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "bench-writer-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("creates the traces directory and JSONL file on first write", () => {
    const tracesDir = join(tempDir, "nested", "traces");
    const writer = createTraceWriter("run-001", { tracesDir });

    // Directory should be created eagerly by createTraceWriter
    expect(existsSync(tracesDir)).toBe(true);

    // File is created on first write
    writer.appendStep(makeStep());
    const filePath = join(tracesDir, "bench-run-001.jsonl");
    expect(existsSync(filePath)).toBe(true);
  });

  it("appendStep() writes a valid JSONL line that round-trips through JSON.parse", () => {
    const tracesDir = join(tempDir, "traces");
    const writer = createTraceWriter("run-002", { tracesDir });

    const step = makeStep({ node_name: "vocab_lookup", duration_ms: 99 });
    writer.appendStep(step);

    const filePath = join(tracesDir, "bench-run-002.jsonl");
    const lines = readFileSync(filePath, "utf8").split("\n").filter(Boolean);
    expect(lines).toHaveLength(1);

    const parsed = JSON.parse(lines[0]);
    expect(parsed.node_name).toBe("vocab_lookup");
    expect(parsed.duration_ms).toBe(99);
    expect(parsed.input_snapshot).toEqual({ text: "I goed to school" });
  });

  it("writeRecord() writes a complete TraceRecord as a single JSONL line", () => {
    const tracesDir = join(tempDir, "traces");
    const writer = createTraceWriter("run-003", { tracesDir });

    const record = makeRecord({ trace_id: "trace-xyz", run_id: "run-003" });
    writer.writeRecord(record);

    const filePath = join(tracesDir, "bench-run-003.jsonl");
    const lines = readFileSync(filePath, "utf8").split("\n").filter(Boolean);
    expect(lines).toHaveLength(1);

    const parsed = JSON.parse(lines[0]);
    expect(parsed.trace_id).toBe("trace-xyz");
    expect(parsed.run_id).toBe("run-003");
    expect(parsed.level).toBe("node");
    expect(parsed.steps).toHaveLength(1);
    expect(parsed.session_meta.cefrLevel).toBe("B1");
  });

  it("appends multiple writes as separate JSONL lines", () => {
    const tracesDir = join(tempDir, "traces");
    const writer = createTraceWriter("run-004", { tracesDir });

    writer.appendStep(makeStep({ node_name: "step_a" }));
    writer.appendStep(makeStep({ node_name: "step_b" }));
    writer.writeRecord(makeRecord({ trace_id: "trace-multi" }));

    const filePath = join(tracesDir, "bench-run-004.jsonl");
    const lines = readFileSync(filePath, "utf8").split("\n").filter(Boolean);
    expect(lines).toHaveLength(3);

    expect(JSON.parse(lines[0]).node_name).toBe("step_a");
    expect(JSON.parse(lines[1]).node_name).toBe("step_b");
    expect(JSON.parse(lines[2]).trace_id).toBe("trace-multi");
  });

  it("close() prevents further writes — subsequent calls are silently skipped", () => {
    const tracesDir = join(tempDir, "traces");
    const writer = createTraceWriter("run-005", { tracesDir });

    writer.appendStep(makeStep({ node_name: "before_close" }));
    writer.close();

    // These should be silently ignored
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    writer.appendStep(makeStep({ node_name: "after_close" }));
    writer.writeRecord(makeRecord());
    warnSpy.mockRestore();

    const filePath = join(tracesDir, "bench-run-005.jsonl");
    const lines = readFileSync(filePath, "utf8").split("\n").filter(Boolean);
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]).node_name).toBe("before_close");
  });

  it("logs a warning but does not throw when writing after close", () => {
    const tracesDir = join(tempDir, "traces");
    const writer = createTraceWriter("run-006", { tracesDir });
    writer.close();

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(() => writer.appendStep(makeStep())).not.toThrow();
    expect(() => writer.writeRecord(makeRecord())).not.toThrow();

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("Write after close"),
    );
    warnSpy.mockRestore();
  });

  it("logs a warning but does not throw when directory is not writable", () => {
    // Use an invalid path that cannot be created
    const badDir = join(tempDir, "nonexistent");
    // Remove the temp dir to simulate a path that can't be created
    rmSync(tempDir, { recursive: true, force: true });
    // Point to a path under a file (not a directory) — mkdir will fail
    const blockerFile = join(tmpdir(), `bench-block-${Date.now()}`);
    const { writeFileSync: wfs } = require("node:fs");
    wfs(blockerFile, "blocker");
    const impossibleDir = join(blockerFile, "subdir", "traces");

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    // Should not throw even though directory creation fails
    expect(() => createTraceWriter("run-fail", { tracesDir: impossibleDir })).not.toThrow();

    // Writes should also not throw (they silently fail)
    const writer = createTraceWriter("run-fail2", { tracesDir: impossibleDir });
    expect(() => writer.appendStep(makeStep())).not.toThrow();

    warnSpy.mockRestore();
    rmSync(blockerFile, { force: true });
  });
});
