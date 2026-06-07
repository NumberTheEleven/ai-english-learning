// Load .env before any module that reads env vars (env file lives in mvp/server/)
import dotenv from "dotenv";
import { resolve } from "node:path";
dotenv.config({ path: resolve(__dirname, "..", "mvp", "server", ".env") });

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { runBenchmark, loadGoldenCases } from "./evaluator/runner";
import { compareRuns } from "./evaluator/comparator";
import { generateReport } from "./evaluator/reporter";
import { synthesize, writeGoldenCases } from "./synthesize/synthesize-engine";
import { getConfig } from "./config";
import type { BenchmarkResult, GoldenCase } from "./types";

// Actual LangGraph node functions — wired up for real benchmark evaluation
import { textEvaluatorNode } from "../mvp/server/src/agents/nodes/text-evaluator.node";
import { pronunciationEvaluatorNode } from "../mvp/server/src/agents/nodes/pronunciation-evaluator.node";
import { sceneEvaluatorNode } from "../mvp/server/src/agents/nodes/scene-evaluator.node";
import { responseAgentNode } from "../mvp/server/src/agents/nodes/response-agent.node";
import { createMockPronunciationEvaluator } from "./helpers/mock-pronunciation";

const NODE_FNS: Record<string, (input: Record<string, unknown>) => Promise<Record<string, unknown>>> = {
  text_evaluator: (input) => textEvaluatorNode(input as any),
  pronunciation_evaluator:
    process.env.BENCH_MOCK_PRONUNCIATION === "true"
      ? (input) => createMockPronunciationEvaluator("medium")(input as any)
      : (input) => pronunciationEvaluatorNode(input as any),
  scene_evaluator: (input) => sceneEvaluatorNode(input as any),
  response_agent: (input) => responseAgentNode(input as any),
};

const USAGE = `
BDD Benchmark CLI

Usage:
  tsx benchmarks/cli.ts run [options]         Run benchmark
  tsx benchmarks/cli.ts report                Generate HTML report from latest run
  tsx benchmarks/cli.ts compare <base> <cur>  Compare two benchmark runs
  tsx benchmarks/cli.ts synthesize [options]  Generate golden cases

Run options:
  --level=<node|turn|session>   Filter by level (default: all)
  --node=<name>                 Filter by node name (level=node only)
  --max-concurrency=<n>         Max concurrent LLM calls (default: 3)

Synthesize options:
  --level=<node|turn|session>   Which level to generate
  --node=<name>                 Target node (level=node)
  --scenario=<name>             Target scenario (level=turn/session)
  --cefr=<level>                Target CEFR level
  --count=<n>                   Number of cases to generate (default: 10)
`;

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === "--help" || command === "-h") {
    console.log(USAGE);
    process.exit(0);
  }

  const params = parseArgs(args.slice(1));

  switch (command) {
    case "run":
      await cmdRun(params);
      break;
    case "report":
      await cmdReport(params);
      break;
    case "compare":
      await cmdCompare(params);
      break;
    case "synthesize":
      await cmdSynthesize(params);
      break;
    default:
      console.error(`Unknown command: ${command}`);
      console.log(USAGE);
      process.exit(1);
  }
}

// ─── Commands ────────────────────────────────────────────────────────────

async function cmdRun(params: Record<string, string>): Promise<void> {
  const config = getConfig();
  const level = params.level;
  const nodeName = params.node;

  console.log(`\n🔬 Running benchmark...`);
  console.log(`   Level: ${level ?? "all"}`);
  if (nodeName) console.log(`   Node: ${nodeName}`);

  // Load cases
  let allCases: GoldenCase[] = [];

  if (level) {
    allCases = loadGoldenCases(level, nodeName);
  } else {
    for (const l of ["node", "turn", "session"]) {
      allCases.push(...loadGoldenCases(l));
    }
  }

  if (allCases.length === 0) {
    console.log("\n⚠️  No golden cases found. Run 'bench:synthesize' first.");
    process.exit(0);
  }

  console.log(`   Cases loaded: ${allCases.length}`);

  const maxConcurrency = parseInt(params["max-concurrency"] ?? "3", 10);

  const result = await runBenchmark({
    cases: allCases,
    executeNode: async (node: string, input: Record<string, unknown>) => {
      const fn = NODE_FNS[node];
      if (!fn) {
        throw new Error(`Unknown node: ${node}. Available: ${Object.keys(NODE_FNS).join(", ")}`);
      }
      // Map golden case input_snapshot → MainLineState shape that nodes expect
      const state = toMainLineState(input);
      const output = await fn(state);
      // Flatten back to { errors: [...] } shape for judge comparison
      return flattenNodeOutput(node, output);
    },
    executeTurn: async (turnCase) => {
      // Build state from TurnCase fields and run through text_evaluator + response_agent
      const state = toMainLineState({
        transcriptText: turnCase.user_input,
        cefrLevel: turnCase.cefr,
        scenarioName: turnCase.scenario,
        sessionPhase: "core",
        conversationHistory: turnCase.conversation_history ?? [],
      });
      const evalResult = await textEvaluatorNode(state as any);
      const fullState = { ...state, ...evalResult };
      const responseResult = await responseAgentNode(fullState as any);
      return {
        textEvaluation: evalResult.textEvaluation,
        aiResponseText: (responseResult as any)?.lastAssistantResponse ?? responseResult,
      };
    },
    executeSession: async (sessionCase) => {
      return { profileFacts: {}, conversationHistory: [] };
    },
    maxConcurrency,
  });

  // Save result
  const reportsDir = config.reportsDir;
  if (!existsSync(reportsDir)) mkdirSync(reportsDir, { recursive: true });
  const resultPath = join(reportsDir, `result-${result.run_id}.json`);
  writeFileSync(resultPath, JSON.stringify(result, null, 2), "utf-8");

  // Print summary
  printSummary(result);
}

async function cmdReport(_params: Record<string, string>): Promise<void> {
  const config = getConfig();
  const reportsDir = config.reportsDir;

  if (!existsSync(reportsDir)) {
    console.log("No reports directory found. Run 'bench:run' first.");
    process.exit(1);
  }

  // Find the latest result file
  const { readdirSync } = await import("node:fs");
  const files = readdirSync(reportsDir)
    .filter((f: string) => f.startsWith("result-") && f.endsWith(".json"))
    .sort()
    .reverse();

  if (files.length === 0) {
    console.log("No benchmark results found. Run 'bench:run' first.");
    process.exit(1);
  }

  const resultPath = join(reportsDir, files[0]);
  const result: BenchmarkResult = JSON.parse(readFileSync(resultPath, "utf-8"));

  // Try to load a previous run for regression comparison
  let regression;
  if (files.length >= 2) {
    const baselinePath = join(reportsDir, files[1]);
    const baseline: BenchmarkResult = JSON.parse(readFileSync(baselinePath, "utf-8"));
    regression = compareRuns(baseline, result);
  }

  const htmlPath = generateReport(result, regression);
  console.log(`\n📊 Report generated: ${htmlPath}`);
}

async function cmdCompare(params: Record<string, string>): Promise<void> {
  const config = getConfig();
  const reportsDir = config.reportsDir;

  const positionalArgs = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (positionalArgs.length < 3) {
    console.log("Usage: bench:compare <baseline-run-id> <current-run-id>");
    process.exit(1);
  }

  const baselineId = positionalArgs[1];
  const currentId = positionalArgs[2];

  const baselinePath = join(reportsDir, `result-${baselineId}.json`);
  const currentPath = join(reportsDir, `result-${currentId}.json`);

  if (!existsSync(baselinePath) || !existsSync(currentPath)) {
    console.log(`Result files not found. Check run IDs.`);
    process.exit(1);
  }

  const baseline: BenchmarkResult = JSON.parse(readFileSync(baselinePath, "utf-8"));
  const current: BenchmarkResult = JSON.parse(readFileSync(currentPath, "utf-8"));

  const report = compareRuns(baseline, current);

  console.log(`\n📊 Regression Report`);
  console.log(`   Baseline: ${baselineId} (${baseline.pass_rate.toFixed(1)}% pass rate)`);
  console.log(`   Current:  ${currentId} (${current.pass_rate.toFixed(1)}% pass rate)`);
  console.log(`   Delta:    ${report.summary.pass_rate_delta >= 0 ? "+" : ""}${report.summary.pass_rate_delta.toFixed(1)}%`);
  console.log(`   Changes:  ${report.total_changes} total`);

  if (report.regressed.length > 0) {
    console.log(`\n   ❌ Regressed (${report.regressed.length}):`);
    for (const item of report.regressed) {
      console.log(`      ${item.case_id} [${item.dimension}]: ${item.baseline_score} → ${item.current_score}`);
    }
  }

  if (report.improved.length > 0) {
    console.log(`\n   ✅ Improved (${report.improved.length}):`);
    for (const item of report.improved) {
      console.log(`      ${item.case_id} [${item.dimension}]: ${item.baseline_score} → ${item.current_score}`);
    }
  }

  if (report.new_failed.length > 0) {
    console.log(`\n   🆕 New failures (${report.new_failed.length}):`);
    for (const item of report.new_failed) {
      console.log(`      ${item.case_id} [${item.dimension}]: score ${item.current_score}`);
    }
  }
}

async function cmdSynthesize(params: Record<string, string>): Promise<void> {
  const level = params.level ?? "node";
  const count = parseInt(params.count ?? "10", 10);

  console.log(`\n🧪 Synthesizing ${count} ${level}-level cases...`);

  const templateParams: Record<string, unknown> = {};

  if (params.node) templateParams.node = params.node;
  if (params.scenario) templateParams.scenario = params.scenario;
  if (params.cefr) templateParams.cefr = params.cefr;

  const cases = await synthesize({
    level: level as "node" | "turn" | "session",
    templateParams,
    count,
  });

  if (cases.length === 0) {
    console.log("⚠️  No cases generated. Check LLM connectivity.");
    process.exit(1);
  }

  // Determine output name
  const name = params.node ?? params.scenario ?? "default";
  writeGoldenCases(cases, level, name);

  console.log(`   ✅ Generated ${cases.length} cases → benchmarks/cases/${level}/${name}.jsonl`);
}

// ─── Input/Output Mapping ───────────────────────────────────────────────

/**
 * Map a golden case input_snapshot to the MainLineState shape that
 * mvp/server nodes expect (sessionMeta, transcriptText, etc.).
 */
function toMainLineState(input: Record<string, unknown>): Record<string, unknown> {
  return {
    transcriptText: input.transcriptText ?? "",
    enrichedTranscript: input.enrichedTranscript ?? null,
    isFinal: input.isFinal ?? true,
    roundIndex: input.roundIndex ?? 0,
    sessionMeta: {
      sessionId: input.sessionId ?? 0,
      userId: input.userId ?? 1,
      scenarioId: input.scenarioId ?? "daily-english",
      scenarioName: input.scenarioName ?? "Daily English",
      aiRole: input.aiRole ?? "Friendly English tutor",
      cefrLevel: input.cefrLevel ?? "B1",
      sessionPhase: input.sessionPhase ?? "core",
      startedAt: Date.now(),
    },
    audioBuffer: input.audioBuffer ?? null,
    audioBase64: input.audioBase64 ?? null,
    abilityScore: input.abilityScore ?? null,
    kgWeaknesses: input.kgWeaknesses ?? [],
    agenda: input.agenda ?? null,
    conversationHistory: input.conversationHistory ?? [],
    textEvaluation: input.textEvaluation ?? null,
    pronunciationEvaluation: input.pronunciationEvaluation ?? null,
  };
}

/**
 * Flatten node StateUpdate output into a judge-friendly shape.
 * The judge LLM receives JSON.stringify(flatOutput) for scoring.
 */
function flattenNodeOutput(node: string, output: Record<string, unknown>): Record<string, unknown> {
  if (node === "text_evaluator") {
    return (output as any).textEvaluation || output;
  }
  if (node === "pronunciation_evaluator") {
    return (output as any).pronunciationEvaluation || output;
  }
  if (node === "scene_evaluator") {
    return (output as any).sceneEvaluation || output;
  }
  return output;
}

// ─── CLI Helpers ─────────────────────────────────────────────────────────

function parseArgs(args: string[]): Record<string, string> {
  const params: Record<string, string> = {};
  for (const arg of args) {
    if (arg.startsWith("--")) {
      const [key, value] = arg.slice(2).split("=");
      params[key] = value ?? "true";
    }
  }
  return params;
}

function printSummary(result: BenchmarkResult): void {
  const passIcon = result.pass_rate >= 80 ? "✅" : result.pass_rate >= 60 ? "⚠️" : "❌";

  console.log(`\n${"═".repeat(50)}`);
  console.log(`  ${passIcon} Benchmark Results: ${result.run_id}`);
  console.log(`${"═".repeat(50)}`);
  console.log(`  Total:    ${result.total_cases} cases`);
  console.log(`  Passed:   ${result.passed}`);
  console.log(`  Failed:   ${result.failed}`);
  console.log(`  Pass Rate: ${result.pass_rate.toFixed(1)}%`);
  console.log(`  Duration:  ${result.started_at} → ${result.ended_at}`);

  if (Object.keys(result.summary.by_dimension).length > 0) {
    console.log(`\n  By Dimension:`);
    for (const [dim, data] of Object.entries(result.summary.by_dimension)) {
      const icon = data.avg_score >= 4 ? "✅" : data.avg_score >= 3 ? "⚠️" : "❌";
      console.log(`    ${icon} ${dim}: avg=${data.avg_score.toFixed(2)}, pass=${data.pass_rate.toFixed(1)}%`);
    }
  }
  console.log(`${"═".repeat(50)}\n`);
}

// ─── Entry point ─────────────────────────────────────────────────────────

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
