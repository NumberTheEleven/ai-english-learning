import type { BenchmarkResult, RegressionReport, RegressionItem } from "../types";

/**
 * Compare two benchmark runs to detect regressions, improvements, and new failures.
 */
export function compareRuns(
  baseline: BenchmarkResult,
  current: BenchmarkResult
): RegressionReport {
  const regressed: RegressionItem[] = [];
  const improved: RegressionItem[] = [];
  const newFailed: RegressionItem[] = [];
  const newPassed: RegressionItem[] = [];

  // Build lookup maps: case_id → avg score per dimension
  const baselineMap = buildCaseScoreMap(baseline);
  const currentMap = buildCaseScoreMap(current);

  // Find changes for cases in both runs
  for (const [caseId, baselineScores] of Object.entries(baselineMap)) {
    const currentScores = currentMap[caseId];
    if (!currentScores) continue; // case removed — skip

    for (const [dimension, baselineScore] of Object.entries(baselineScores)) {
      const currentScore = currentScores[dimension];
      if (currentScore === undefined) continue;

      const delta = currentScore - baselineScore;

      if (delta <= -1) {
        regressed.push({
          case_id: caseId,
          type: "regressed",
          baseline_score: baselineScore,
          current_score: currentScore,
          delta,
          dimension,
        });
      } else if (delta >= 1) {
        improved.push({
          case_id: caseId,
          type: "improved",
          baseline_score: baselineScore,
          current_score: currentScore,
          delta,
          dimension,
        });
      }
    }
  }

  // Find new cases in current run
  for (const [caseId, currentScores] of Object.entries(currentMap)) {
    if (baselineMap[caseId]) continue; // already handled

    for (const [dimension, currentScore] of Object.entries(currentScores)) {
      // Check if the case passed or failed
      const caseResult = current.results.find((r) => r.case_id === caseId);
      if (caseResult && !caseResult.passed) {
        newFailed.push({
          case_id: caseId,
          type: "new_failed",
          current_score: currentScore,
          delta: 0,
          dimension,
        });
      } else {
        newPassed.push({
          case_id: caseId,
          type: "new_passed",
          current_score: currentScore,
          delta: 0,
          dimension,
        });
      }
    }
  }

  return {
    baseline_run_id: baseline.run_id,
    current_run_id: current.run_id,
    total_changes: regressed.length + improved.length + newFailed.length + newPassed.length,
    regressed,
    improved,
    new_failed: newFailed,
    new_passed: newPassed,
    summary: {
      baseline_pass_rate: baseline.pass_rate,
      current_pass_rate: current.pass_rate,
      pass_rate_delta: Math.round((current.pass_rate - baseline.pass_rate) * 100) / 100,
    },
  };
}

/**
 * Build a map of case_id → { dimension → average score }
 */
function buildCaseScoreMap(
  result: BenchmarkResult
): Record<string, Record<string, number>> {
  const map: Record<string, Record<string, number>> = {};

  for (const caseResult of result.results) {
    if (!map[caseResult.case_id]) {
      map[caseResult.case_id] = {};
    }

    for (const judge of caseResult.judge_results) {
      map[caseResult.case_id][judge.dimension] = judge.score;
    }
  }

  return map;
}
