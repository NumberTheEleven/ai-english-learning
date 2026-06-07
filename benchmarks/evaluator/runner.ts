import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type {
  BenchmarkResult,
  BenchmarkCaseResult,
  GoldenCase,
  NodeCase,
  TurnCase,
  SessionCase,
  TraceRecord,
  EvaluationCriterion,
} from "../types";
import { getConfig } from "../config";
import { judgeAll } from "./judge";

/**
 * Run benchmark on a set of golden cases.
 */
export async function runBenchmark(options: {
  cases: GoldenCase[];
  executeNode?: (node: string, input: Record<string, unknown>) => Promise<Record<string, unknown>>;
  executeTurn?: (turnCase: TurnCase) => Promise<Record<string, unknown>>;
  executeSession?: (sessionCase: SessionCase) => Promise<Record<string, unknown>>;
  maxConcurrency?: number;
}): Promise<BenchmarkResult> {
  const config = getConfig();
  const runId = `bench-${Date.now()}-${randomUUID().slice(0, 8)}`;
  const startedAt = new Date().toISOString();

  const concurrency = options.maxConcurrency ?? config.maxConcurrency;
  const results: BenchmarkCaseResult[] = [];

  // Process cases with concurrency control
  const queue = [...options.cases];
  const workers: Promise<void>[] = [];

  for (let i = 0; i < Math.min(concurrency, queue.length); i++) {
    workers.push(
      (async () => {
        while (queue.length > 0) {
          const c = queue.shift();
          if (!c) break;
          const result = await evaluateCase(c, runId, options);
          results.push(result);
        }
      })()
    );
  }

  await Promise.all(workers);

  const endedAt = new Date().toISOString();
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  return {
    run_id: runId,
    started_at: startedAt,
    ended_at: endedAt,
    total_cases: results.length,
    passed,
    failed,
    pass_rate: results.length > 0 ? Math.round((passed / results.length) * 10000) / 100 : 0,
    results,
    summary: buildSummary(results),
  };
}

async function evaluateCase(
  goldenCase: GoldenCase,
  runId: string,
  options: {
    executeNode?: (node: string, input: Record<string, unknown>) => Promise<Record<string, unknown>>;
    executeTurn?: (turnCase: TurnCase) => Promise<Record<string, unknown>>;
    executeSession?: (sessionCase: SessionCase) => Promise<Record<string, unknown>>;
  }
): Promise<BenchmarkCaseResult> {
  const startTime = performance.now();
  const traceId = randomUUID();

  try {
    let actualOutput: Record<string, unknown>;
    let criteria: EvaluationCriterion[];

    if ("node" in goldenCase) {
      // NodeCase
      const nc = goldenCase as NodeCase;
      if (!options.executeNode) {
        throw new Error(`No executeNode function provided for node case: ${nc.case_id}`);
      }
      actualOutput = await options.executeNode(nc.node, nc.input_snapshot);
      criteria = nc.criteria;
    } else if ("user_input" in goldenCase) {
      // TurnCase
      const tc = goldenCase as TurnCase;
      if (!options.executeTurn) {
        throw new Error(`No executeTurn function provided for turn case: ${tc.case_id}`);
      }
      actualOutput = await options.executeTurn(tc);
      criteria = tc.expected_response_criteria;
    } else {
      // SessionCase
      const sc = goldenCase as SessionCase;
      if (!options.executeSession) {
        throw new Error(`No executeSession function provided for session case: ${sc.case_id}`);
      }
      actualOutput = await options.executeSession(sc);
      criteria = sc.session_level_criteria;
    }

    // Judge the output
    const judgeResults = await judgeAll(
      goldenCase.case_id,
      criteria,
      JSON.stringify(actualOutput, null, 2)
    );

    const allPassed = judgeResults.every((j) => j.passed);

    return {
      case_id: goldenCase.case_id,
      case_version: goldenCase.version,
      passed: allPassed,
      judge_results: judgeResults,
      trace_id: traceId,
      total_duration_ms: Math.round(performance.now() - startTime),
    };
  } catch (err) {
    return {
      case_id: goldenCase.case_id,
      case_version: goldenCase.version,
      passed: false,
      judge_results: [],
      trace_id: traceId,
      total_duration_ms: Math.round(performance.now() - startTime),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function buildSummary(results: BenchmarkCaseResult[]): BenchmarkResult["summary"] {
  const byDimension: Record<string, { scores: number[]; passed: number; total: number }> = {};
  const byLevel: Record<string, { total: number; passed: number }> = {};

  for (const r of results) {
    for (const j of r.judge_results) {
      if (!byDimension[j.dimension]) {
        byDimension[j.dimension] = { scores: [], passed: 0, total: 0 };
      }
      byDimension[j.dimension].scores.push(j.score);
      byDimension[j.dimension].total++;
      if (j.passed) byDimension[j.dimension].passed++;
    }
  }

  const dimSummary: Record<string, { avg_score: number; pass_rate: number }> = {};
  for (const [dim, data] of Object.entries(byDimension)) {
    const avgScore = data.scores.length > 0
      ? Math.round((data.scores.reduce((a, b) => a + b, 0) / data.scores.length) * 100) / 100
      : 0;
    const passRate = data.total > 0
      ? Math.round((data.passed / data.total) * 10000) / 100
      : 0;
    dimSummary[dim] = { avg_score: avgScore, pass_rate: passRate };
  }

  return {
    by_dimension: dimSummary,
    by_level: byLevel,
  };
}

/**
 * Load golden cases from JSONL files.
 */
export function loadGoldenCases(level: string, name?: string): GoldenCase[] {
  const config = getConfig();
  const dir = join(config.casesDir, level);

  try {
    const files = name ? [`${name}.jsonl`] : readdirSync(dir).filter((f) => f.endsWith(".jsonl"));
    const cases: GoldenCase[] = [];

    for (const file of files) {
      const filePath = join(dir, file);
      const content = readFileSync(filePath, "utf-8");
      const lines = content.split("\n").filter((l) => l.trim());

      for (const line of lines) {
        try {
          cases.push(JSON.parse(line) as GoldenCase);
        } catch {
          // skip invalid lines
        }
      }
    }

    return cases;
  } catch {
    return [];
  }
}
