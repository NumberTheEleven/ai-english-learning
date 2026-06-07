// ─── Trace ───────────────────────────────────────────────────────────────

export interface TraceStep {
  node_name: string;
  input_snapshot: Record<string, unknown>;
  output_snapshot: Record<string, unknown>;
  duration_ms: number;
  timestamp: string; // ISO 8601
}

export interface SessionMeta {
  sessionId: string;
  scenario: string;
  cefrLevel: string;
  currentMode: string;
}

export interface TraceRecord {
  trace_id: string;
  run_id: string;
  level: "node" | "turn" | "session";
  session_meta: SessionMeta;
  steps: TraceStep[];
  started_at: string;
  ended_at: string;
}

// ─── Golden Cases ────────────────────────────────────────────────────────

export type EvaluationDimension =
  | "correctness"
  | "teaching_quality"
  | "robustness"
  | "consistency";

export interface EvaluationCriterion {
  dimension: EvaluationDimension;
  description: string;
  min_score: number; // 1-5, default 3
}

export interface NodeCase {
  case_id: string;
  version: string;
  node: string;
  input_snapshot: Record<string, unknown>;
  expected_output: Record<string, unknown>;
  criteria: EvaluationCriterion[];
  generated_at: string;
  generation_params: Record<string, unknown>;
}

export interface TurnCase {
  case_id: string;
  version: string;
  scenario: string;
  cefr: string;
  user_input: string;
  conversation_history?: Array<{ role: string; text: string }>;
  expected_response_criteria: EvaluationCriterion[];
  expected_grammar_errors?: Array<{ type: string; original: string }>;
  expected_guard_result: "pass" | "fail";
  generated_at: string;
  generation_params: Record<string, unknown>;
}

export interface SessionCase {
  case_id: string;
  version: string;
  scenario: string;
  cefr: string;
  turns: TurnCase[];
  expected_profile_updates: {
    known_vocab?: string[];
    weakGrammar?: Array<{ type: string; count: number }>;
  };
  session_level_criteria: EvaluationCriterion[];
  generated_at: string;
  generation_params: Record<string, unknown>;
}

export type GoldenCase = NodeCase | TurnCase | SessionCase;

// ─── Judge ───────────────────────────────────────────────────────────────

export interface JudgeResult {
  case_id: string;
  dimension: string;
  score: number; // 1-5
  reasoning: string;
  passed: boolean;
  judge_model: string;
  judge_latency_ms: number;
}

// ─── Benchmark ───────────────────────────────────────────────────────────

export interface BenchmarkCaseResult {
  case_id: string;
  case_version: string;
  passed: boolean;
  judge_results: JudgeResult[];
  trace_id: string;
  total_duration_ms: number;
  error?: string;
}

export interface DimensionSummary {
  avg_score: number;
  pass_rate: number;
}

export interface LevelSummary {
  total: number;
  passed: number;
}

export interface BenchmarkResult {
  run_id: string;
  started_at: string;
  ended_at: string;
  total_cases: number;
  passed: number;
  failed: number;
  pass_rate: number;
  results: BenchmarkCaseResult[];
  summary: {
    by_dimension: Record<string, DimensionSummary>;
    by_level: Record<string, LevelSummary>;
  };
}

// ─── Regression ──────────────────────────────────────────────────────────

export interface RegressionItem {
  case_id: string;
  type: "regressed" | "improved" | "new_failed" | "new_passed";
  baseline_score?: number;
  current_score?: number;
  delta: number;
  dimension: string;
}

export interface RegressionReport {
  baseline_run_id: string;
  current_run_id: string;
  total_changes: number;
  regressed: RegressionItem[];
  improved: RegressionItem[];
  new_failed: RegressionItem[];
  new_passed: RegressionItem[];
  summary: {
    baseline_pass_rate: number;
    current_pass_rate: number;
    pass_rate_delta: number;
  };
}

// ─── Config ──────────────────────────────────────────────────────────────

export interface BenchmarkConfig {
  tracesDir: string;
  casesDir: string;
  reportsDir: string;
  judgeModel: "deepseek" | "gpt-4o";
  defaultThreshold: number;
  maxConcurrency: number;
  traceEnabled: boolean;
}
