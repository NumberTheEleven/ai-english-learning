import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { BenchmarkResult, RegressionReport } from "../types";
import { getConfig } from "../config";

/**
 * Generate an HTML benchmark report.
 */
export function generateReport(
  result: BenchmarkResult,
  regression?: RegressionReport
): string {
  const config = getConfig();
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const htmlPath = join(config.reportsDir, `benchmark-${timestamp}.html`);
  const jsonPath = join(config.reportsDir, `benchmark-${timestamp}.json`);

  // Ensure reports directory exists
  if (!existsSync(config.reportsDir)) {
    mkdirSync(config.reportsDir, { recursive: true });
  }

  // Write JSON report
  writeFileSync(jsonPath, JSON.stringify(result, null, 2), "utf-8");

  // Generate HTML
  const html = buildHtml(result, regression);
  writeFileSync(htmlPath, html, "utf-8");

  return htmlPath;
}

/**
 * Generate a JSON-only report (for programmatic consumption).
 */
export function generateJsonReport(result: BenchmarkResult): string {
  const config = getConfig();
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const jsonPath = join(config.reportsDir, `benchmark-${timestamp}.json`);

  if (!existsSync(config.reportsDir)) {
    mkdirSync(config.reportsDir, { recursive: true });
  }

  writeFileSync(jsonPath, JSON.stringify(result, null, 2), "utf-8");
  return jsonPath;
}

function buildHtml(result: BenchmarkResult, regression?: RegressionReport): string {
  const passRateClass = result.pass_rate >= 80 ? "good" : result.pass_rate >= 60 ? "medium" : "bad";
  const failedCases = result.results.filter((r) => !r.passed);

  let dimensionRows = "";
  for (const [dim, data] of Object.entries(result.summary.by_dimension)) {
    const scoreClass = data.avg_score >= 4 ? "good" : data.avg_score >= 3 ? "medium" : "bad";
    dimensionRows += `
      <tr>
        <td>${dim}</td>
        <td class="${scoreClass}">${data.avg_score.toFixed(2)}</td>
        <td>${data.pass_rate.toFixed(1)}%</td>
      </tr>`;
  }

  let failedRows = "";
  for (const fc of failedCases) {
    const reasons = fc.judge_results
      .filter((j) => !j.passed)
      .map((j) => `[${j.dimension}] ${j.reasoning}`)
      .join("; ");
    const errorMsg = fc.error ? `<div class="note error">${fc.error}</div>` : "";
    failedRows += `
      <tr>
        <td>${fc.case_id}</td>
        <td>${fc.case_version}</td>
        <td class="bad">${fc.judge_results.map((j) => `${j.dimension}: ${j.score}`).join(", ")}</td>
        <td>${reasons}${errorMsg}</td>
      </tr>`;
  }

  let regressionSection = "";
  if (regression && regression.total_changes > 0) {
    let regRows = "";
    for (const item of regression.regressed) {
      regRows += `<tr class="error"><td>${item.case_id}</td><td>${item.dimension}</td><td>${item.baseline_score} → ${item.current_score} (${item.delta})</td></tr>`;
    }
    for (const item of regression.improved) {
      regRows += `<tr class="good"><td>${item.case_id}</td><td>${item.dimension}</td><td>${item.baseline_score} → ${item.current_score} (+${item.delta})</td></tr>`;
    }

    regressionSection = `
      <h2>Regression Analysis</h2>
      <div class="note ${regression.summary.pass_rate_delta >= 0 ? "note" : "warning"}">
        Pass rate: ${regression.summary.baseline_pass_rate.toFixed(1)}% → ${regression.summary.current_pass_rate.toFixed(1)}%
        (${regression.summary.pass_rate_delta >= 0 ? "+" : ""}${regression.summary.pass_rate_delta.toFixed(1)}%)
      </div>
      <table>
        <thead><tr><th>Case</th><th>Dimension</th><th>Score Change</th></tr></thead>
        <tbody>${regRows}</tbody>
      </table>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Benchmark Report — ${result.run_id}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 1000px; margin: 0 auto; padding: 20px; color: #333; }
  h1 { text-align: center; color: #1a73e8; }
  h2 { color: #333; border-bottom: 2px solid #1a73e8; padding-bottom: 8px; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; }
  th { background: #1a73e8; color: white; padding: 10px 12px; text-align: left; }
  td { padding: 8px 12px; border-bottom: 1px solid #e0e0e0; }
  tr:hover { background: #f5f5f5; }
  .good { color: #0d8043; font-weight: bold; }
  .medium { color: #e37400; font-weight: bold; }
  .bad { color: #c5221f; font-weight: bold; }
  .note { padding: 12px 16px; border-radius: 4px; margin: 12px 0; background: #e8f0fe; border-left: 4px solid #1a73e8; }
  .note.warning { background: #fef7e0; border-left-color: #e37400; }
  .note.error { background: #fce8e6; border-left-color: #c5221f; }
  .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin: 20px 0; }
  .summary-card { padding: 20px; border-radius: 8px; background: #f8f9fa; text-align: center; }
  .summary-card .value { font-size: 2em; font-weight: bold; }
  .meta { text-align: center; color: #666; margin-bottom: 24px; }
</style>
</head>
<body>
  <h1>Benchmark Report</h1>
  <p class="meta">Run ID: ${result.run_id} | ${result.started_at} → ${result.ended_at}</p>

  <div class="summary-grid">
    <div class="summary-card">
      <div>Total Cases</div>
      <div class="value">${result.total_cases}</div>
    </div>
    <div class="summary-card">
      <div>Pass Rate</div>
      <div class="value ${passRateClass}">${result.pass_rate.toFixed(1)}%</div>
    </div>
    <div class="summary-card">
      <div>Passed</div>
      <div class="value good">${result.passed}</div>
    </div>
    <div class="summary-card">
      <div>Failed</div>
      <div class="value ${result.failed > 0 ? "bad" : "good"}">${result.failed}</div>
    </div>
  </div>

  <h2>Score by Dimension</h2>
  <table>
    <thead><tr><th>Dimension</th><th>Avg Score</th><th>Pass Rate</th></tr></thead>
    <tbody>${dimensionRows}</tbody>
  </table>

  ${failedCases.length > 0 ? `
  <h2>Failed Cases (${failedCases.length})</h2>
  <table>
    <thead><tr><th>Case ID</th><th>Version</th><th>Scores</th><th>Reasoning</th></tr></thead>
    <tbody>${failedRows}</tbody>
  </table>` : '<div class="note">All cases passed!</div>'}

  ${regressionSection}

  <footer style="margin-top: 40px; color: #999; text-align: center;">
    Generated by BDD Benchmark Framework | ${new Date().toISOString()}
  </footer>
</body>
</html>`;
}
