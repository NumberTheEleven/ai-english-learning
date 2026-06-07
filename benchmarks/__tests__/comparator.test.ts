// @vitest-environment node
import { describe, it, expect } from "vitest";
import { compareRuns } from "../evaluator/comparator";
import type {
  BenchmarkResult,
  BenchmarkCaseResult,
  JudgeResult,
  RegressionReport,
} from "../types";

// ─── Fixtures ────────────────────────────────────────────────────────────

function makeJudgeResult(
  overrides?: Partial<JudgeResult>,
): JudgeResult {
  return {
    case_id: "case-001",
    dimension: "correctness",
    score: 4,
    reasoning: "Good output",
    passed: true,
    judge_model: "deepseek",
    judge_latency_ms: 120,
    ...overrides,
  };
}

function makeCaseResult(
  overrides?: Partial<BenchmarkCaseResult>,
): BenchmarkCaseResult {
  return {
    case_id: "case-001",
    case_version: "1.0.0",
    passed: true,
    judge_results: [makeJudgeResult()],
    trace_id: "trace-001",
    total_duration_ms: 500,
    ...overrides,
  };
}

function makeBenchmarkResult(
  overrides?: Partial<BenchmarkResult>,
): BenchmarkResult {
  return {
    run_id: "run-baseline",
    started_at: "2026-06-06T10:00:00.000Z",
    ended_at: "2026-06-06T10:05:00.000Z",
    total_cases: 1,
    passed: 1,
    failed: 0,
    pass_rate: 1.0,
    results: [makeCaseResult()],
    summary: {
      by_dimension: {
        correctness: { avg_score: 4, pass_rate: 1.0 },
      },
      by_level: {
        node: { total: 1, passed: 1 },
      },
    },
    ...overrides,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────

describe("compareRuns", () => {
  // ── Regressions ──────────────────────────────────────────────────────

  it("identifies regressed cases when score drops by ≥ 1", () => {
    const baseline = makeBenchmarkResult({
      run_id: "run-base",
      results: [
        makeCaseResult({
          case_id: "case-regress",
          judge_results: [
            makeJudgeResult({ case_id: "case-regress", score: 5, dimension: "correctness" }),
          ],
        }),
      ],
    });

    const current = makeBenchmarkResult({
      run_id: "run-curr",
      results: [
        makeCaseResult({
          case_id: "case-regress",
          judge_results: [
            makeJudgeResult({ case_id: "case-regress", score: 3, dimension: "correctness" }),
          ],
        }),
      ],
    });

    const report = compareRuns(baseline, current);

    expect(report.regressed).toHaveLength(1);
    expect(report.regressed[0]).toMatchObject({
      case_id: "case-regress",
      type: "regressed",
      baseline_score: 5,
      current_score: 3,
      delta: -2,
      dimension: "correctness",
    });
  });

  it("does NOT flag as regressed when score drops by less than 1", () => {
    // Scores are integers in practice, so a drop of 0 means identical.
    // But let's verify: delta must be ≤ -1.
    const baseline = makeBenchmarkResult({
      results: [
        makeCaseResult({
          case_id: "case-stable",
          judge_results: [
            makeJudgeResult({ case_id: "case-stable", score: 4 }),
          ],
        }),
      ],
    });
    const current = makeBenchmarkResult({
      results: [
        makeCaseResult({
          case_id: "case-stable",
          judge_results: [
            makeJudgeResult({ case_id: "case-stable", score: 4 }),
          ],
        }),
      ],
    });

    const report = compareRuns(baseline, current);
    expect(report.regressed).toHaveLength(0);
  });

  // ── Improvements ─────────────────────────────────────────────────────

  it("identifies improved cases when score rises by ≥ 1", () => {
    const baseline = makeBenchmarkResult({
      run_id: "run-base",
      results: [
        makeCaseResult({
          case_id: "case-improve",
          judge_results: [
            makeJudgeResult({ case_id: "case-improve", score: 2, dimension: "teaching_quality" }),
          ],
        }),
      ],
    });

    const current = makeBenchmarkResult({
      run_id: "run-curr",
      results: [
        makeCaseResult({
          case_id: "case-improve",
          judge_results: [
            makeJudgeResult({ case_id: "case-improve", score: 4, dimension: "teaching_quality" }),
          ],
        }),
      ],
    });

    const report = compareRuns(baseline, current);

    expect(report.improved).toHaveLength(1);
    expect(report.improved[0]).toMatchObject({
      case_id: "case-improve",
      type: "improved",
      baseline_score: 2,
      current_score: 4,
      delta: 2,
      dimension: "teaching_quality",
    });
  });

  // ── New failures ─────────────────────────────────────────────────────

  it("identifies new_failed cases present only in current run that did not pass", () => {
    const baseline = makeBenchmarkResult({
      run_id: "run-base",
      results: [],
      total_cases: 0,
      passed: 0,
      failed: 0,
      pass_rate: 0,
    });

    const current = makeBenchmarkResult({
      run_id: "run-curr",
      results: [
        makeCaseResult({
          case_id: "case-new-fail",
          passed: false,
          judge_results: [
            makeJudgeResult({ case_id: "case-new-fail", score: 1, dimension: "robustness", passed: false }),
          ],
        }),
      ],
    });

    const report = compareRuns(baseline, current);

    expect(report.new_failed).toHaveLength(1);
    expect(report.new_failed[0]).toMatchObject({
      case_id: "case-new-fail",
      type: "new_failed",
      current_score: 1,
      dimension: "robustness",
    });
  });

  it("identifies new_passed cases present only in current run that passed", () => {
    const baseline = makeBenchmarkResult({
      run_id: "run-base",
      results: [],
      total_cases: 0,
      passed: 0,
      failed: 0,
      pass_rate: 0,
    });

    const current = makeBenchmarkResult({
      run_id: "run-curr",
      results: [
        makeCaseResult({
          case_id: "case-new-pass",
          passed: true,
          judge_results: [
            makeJudgeResult({ case_id: "case-new-pass", score: 4, dimension: "correctness" }),
          ],
        }),
      ],
    });

    const report = compareRuns(baseline, current);

    expect(report.new_passed).toHaveLength(1);
    expect(report.new_passed[0]).toMatchObject({
      case_id: "case-new-pass",
      type: "new_passed",
      current_score: 4,
      dimension: "correctness",
    });
  });

  // ── Identical runs ──────────────────────────────────────────────────

  it("returns no changes when baseline and current are identical", () => {
    const result = makeBenchmarkResult({
      results: [
        makeCaseResult({
          case_id: "case-a",
          judge_results: [
            makeJudgeResult({ case_id: "case-a", score: 4, dimension: "correctness" }),
            makeJudgeResult({ case_id: "case-a", score: 3, dimension: "robustness" }),
          ],
        }),
        makeCaseResult({
          case_id: "case-b",
          judge_results: [
            makeJudgeResult({ case_id: "case-b", score: 5, dimension: "teaching_quality" }),
          ],
        }),
      ],
      total_cases: 2,
      passed: 2,
    });

    // Clone: same data for both baseline and current
    const baseline = { ...result, run_id: "run-base" };
    const current = { ...result, run_id: "run-curr" };

    const report = compareRuns(baseline, current);

    expect(report.regressed).toHaveLength(0);
    expect(report.improved).toHaveLength(0);
    expect(report.new_failed).toHaveLength(0);
    expect(report.new_passed).toHaveLength(0);
    expect(report.total_changes).toBe(0);
  });

  // ── Summary / pass_rate_delta ────────────────────────────────────────

  it("calculates correct summary with pass_rate_delta", () => {
    const baseline = makeBenchmarkResult({
      run_id: "run-base",
      pass_rate: 0.8,
      results: [
        makeCaseResult({
          case_id: "case-x",
          judge_results: [makeJudgeResult({ case_id: "case-x", score: 4 })],
        }),
      ],
    });

    const current = makeBenchmarkResult({
      run_id: "run-curr",
      pass_rate: 0.6,
      results: [
        makeCaseResult({
          case_id: "case-x",
          judge_results: [makeJudgeResult({ case_id: "case-x", score: 2 })],
        }),
      ],
    });

    const report = compareRuns(baseline, current);

    expect(report.summary.baseline_pass_rate).toBe(0.8);
    expect(report.summary.current_pass_rate).toBe(0.6);
    expect(report.summary.pass_rate_delta).toBe(-0.2);
  });

  it("pass_rate_delta is positive when current run is better", () => {
    const baseline = makeBenchmarkResult({
      run_id: "run-base",
      pass_rate: 0.5,
      results: [
        makeCaseResult({
          case_id: "case-y",
          judge_results: [makeJudgeResult({ case_id: "case-y", score: 3 })],
        }),
      ],
    });

    const current = makeBenchmarkResult({
      run_id: "run-curr",
      pass_rate: 0.9,
      results: [
        makeCaseResult({
          case_id: "case-y",
          judge_results: [makeJudgeResult({ case_id: "case-y", score: 3 })],
        }),
      ],
    });

    const report = compareRuns(baseline, current);
    expect(report.summary.pass_rate_delta).toBe(0.4);
  });

  it("pass_rate_delta rounds to 2 decimal places", () => {
    const baseline = makeBenchmarkResult({
      run_id: "run-base",
      pass_rate: 1 / 3, // 0.33333...
      results: [],
    });
    const current = makeBenchmarkResult({
      run_id: "run-curr",
      pass_rate: 2 / 3, // 0.66666...
      results: [],
    });

    const report = compareRuns(baseline, current);
    // delta = 0.33333... → rounded to 0.33
    expect(report.summary.pass_rate_delta).toBe(0.33);
  });

  // ── Empty runs ──────────────────────────────────────────────────────

  it("handles empty baseline and empty current — no changes", () => {
    const empty = (runId: string): BenchmarkResult =>
      makeBenchmarkResult({
        run_id: runId,
        total_cases: 0,
        passed: 0,
        failed: 0,
        pass_rate: 0,
        results: [],
      });

    const report = compareRuns(empty("run-base"), empty("run-curr"));

    expect(report.total_changes).toBe(0);
    expect(report.regressed).toHaveLength(0);
    expect(report.improved).toHaveLength(0);
    expect(report.new_failed).toHaveLength(0);
    expect(report.new_passed).toHaveLength(0);
    expect(report.summary.baseline_pass_rate).toBe(0);
    expect(report.summary.current_pass_rate).toBe(0);
    expect(report.summary.pass_rate_delta).toBe(0);
  });

  it("handles empty baseline with cases in current — all are new", () => {
    const baseline = makeBenchmarkResult({
      run_id: "run-base",
      total_cases: 0,
      passed: 0,
      failed: 0,
      pass_rate: 0,
      results: [],
    });

    const current = makeBenchmarkResult({
      run_id: "run-curr",
      total_cases: 2,
      passed: 1,
      failed: 1,
      pass_rate: 0.5,
      results: [
        makeCaseResult({
          case_id: "case-new-pass",
          passed: true,
          judge_results: [
            makeJudgeResult({ case_id: "case-new-pass", score: 4, dimension: "correctness" }),
          ],
        }),
        makeCaseResult({
          case_id: "case-new-fail",
          passed: false,
          judge_results: [
            makeJudgeResult({ case_id: "case-new-fail", score: 1, dimension: "correctness", passed: false }),
          ],
        }),
      ],
    });

    const report = compareRuns(baseline, current);

    expect(report.new_passed).toHaveLength(1);
    expect(report.new_passed[0].case_id).toBe("case-new-pass");
    expect(report.new_failed).toHaveLength(1);
    expect(report.new_failed[0].case_id).toBe("case-new-fail");
    expect(report.regressed).toHaveLength(0);
    expect(report.improved).toHaveLength(0);
  });

  // ── Mixed scenario ─────────────────────────────────────────────────

  it("handles a mixed scenario with regressions, improvements, and new cases simultaneously", () => {
    const baseline = makeBenchmarkResult({
      run_id: "run-base",
      pass_rate: 0.75,
      results: [
        makeCaseResult({
          case_id: "case-regress",
          judge_results: [
            makeJudgeResult({ case_id: "case-regress", score: 5, dimension: "correctness" }),
          ],
        }),
        makeCaseResult({
          case_id: "case-improve",
          judge_results: [
            makeJudgeResult({ case_id: "case-improve", score: 2, dimension: "robustness" }),
          ],
        }),
        makeCaseResult({
          case_id: "case-stable",
          judge_results: [
            makeJudgeResult({ case_id: "case-stable", score: 4, dimension: "teaching_quality" }),
          ],
        }),
      ],
    });

    const current = makeBenchmarkResult({
      run_id: "run-curr",
      pass_rate: 0.5,
      results: [
        makeCaseResult({
          case_id: "case-regress",
          judge_results: [
            makeJudgeResult({ case_id: "case-regress", score: 3, dimension: "correctness" }),
          ],
        }),
        makeCaseResult({
          case_id: "case-improve",
          judge_results: [
            makeJudgeResult({ case_id: "case-improve", score: 5, dimension: "robustness" }),
          ],
        }),
        makeCaseResult({
          case_id: "case-stable",
          judge_results: [
            makeJudgeResult({ case_id: "case-stable", score: 4, dimension: "teaching_quality" }),
          ],
        }),
        makeCaseResult({
          case_id: "case-brand-new",
          passed: false,
          judge_results: [
            makeJudgeResult({ case_id: "case-brand-new", score: 1, dimension: "consistency", passed: false }),
          ],
        }),
      ],
    });

    const report = compareRuns(baseline, current);

    expect(report.regressed).toHaveLength(1);
    expect(report.regressed[0].case_id).toBe("case-regress");

    expect(report.improved).toHaveLength(1);
    expect(report.improved[0].case_id).toBe("case-improve");

    expect(report.new_failed).toHaveLength(1);
    expect(report.new_failed[0].case_id).toBe("case-brand-new");

    // total_changes = 1 regressed + 1 improved + 1 new_failed + 0 new_passed
    expect(report.total_changes).toBe(3);

    expect(report.baseline_run_id).toBe("run-base");
    expect(report.current_run_id).toBe("run-curr");
    expect(report.summary.pass_rate_delta).toBe(-0.25);
  });
});
