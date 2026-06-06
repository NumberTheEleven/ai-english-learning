export interface ScenarioInfo {
  code: string;
  name: string;
  description: string;
  cefrLevel: string;
  aiRole: string;
  phases: { phase: string; role: string | null }[];
  vocabularyCount: number;
  grammarCount: number;
}

export interface Scenario {
  code: string;
  name: string;
  description: string;
  aiRole: string;
  cefrLevel: string;
  vocabulary: string[];
  grammar: string[];
}

export interface PhaseInfo {
  phase: string;
  role: string | null;
  instructions: string;
  focus: string[];
  openingLine?: string | null;
}

export interface SessionConfig {
  sessionId: number;
  scenario: Scenario;
  currentPhase: PhaseInfo;
  allPhases: PhaseInfo[];
  openingLine: string;
}

export interface Correction {
  type: "grammar" | "word_choice" | "unnatural_expression" | "collocation";
  original: string;
  correction: string;
  explanation_zh: string;
}

export interface TextResponse {
  response: string;
  corrections: Correction[];
  trace: unknown[];
  round: number;
  duration_ms: number;
  error: string | null;
  enrichedTranscript: unknown | null;
}
