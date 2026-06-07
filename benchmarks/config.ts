import type { BenchmarkConfig } from "./types";

const DEFAULT_CONFIG: BenchmarkConfig = {
  tracesDir: "benchmarks/traces",
  casesDir: "benchmarks/cases",
  reportsDir: "benchmarks/reports",
  judgeModel: (process.env.BENCH_JUDGE_MODEL as BenchmarkConfig["judgeModel"]) ?? "deepseek",
  defaultThreshold: 3,
  maxConcurrency: 3,
  traceEnabled: process.env.TRACE_ENABLED === "true",
};

export function getConfig(overrides?: Partial<BenchmarkConfig>): BenchmarkConfig {
  return { ...DEFAULT_CONFIG, ...overrides };
}
