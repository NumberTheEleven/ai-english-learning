/**
 * LangGraph State Definition — v3.0
 * Defines the complete state that flows through the main line pipeline
 */

import { Annotation } from "@langchain/langgraph";
import type { PronunciationScores, PhonemeError, EnrichedTranscript } from "../adapters/types.js";
import type { DeliveryStatus } from "../pipeline/delivery-tracker.js";
import type { FluencyMetrics } from "../pipeline/fluency-calculator.js";

// ============================================================================
// State Types
// ============================================================================

/** Text evaluation result from Text Evaluator */
export interface TextError {
  type: "grammar" | "word_choice" | "unnatural_expression" | "collocation";
  original: string;
  correction: string;
  explanation_zh: string;
}

export interface TextEvaluationResult {
  errors: TextError[];
  summary?: string;
}

/** Pronunciation evaluation result */
export interface PronunciationEvaluationResult {
  scores: PronunciationScores;
  phonemeErrors: PhonemeError[];
  duration: number;
}

/** Scene evaluation result from Scene Evaluator */
export interface SceneEvaluationIssue {
  type: "role_break" | "topic_drift" | "register_mismatch" | "task_incomplete";
  description: string;
  severity: "minor" | "moderate" | "major";
}

export interface SceneEvaluationResult {
  isAppropriate: boolean;
  score: number;
  issues: SceneEvaluationIssue[];
  suggestion: string | null;
}

/** Teaching strategy from Teaching Engine (now populated by Response Agent) */
export type TeachingStrategy =
  | "answer_question"
  | "active_correction"
  | "expression_upgrade"
  | "follow_up_question";

export interface TeachingEngineOutput {
  strategy: TeachingStrategy;
  reasoning: string;
  teachingInstructions: string[];
  targetVocabulary: string[] | null;
  targetGrammar: string | null;
  correctionTarget: string | null;
  shouldAskFollowUp: boolean;
  followUpTopic: string | null;
}

/** Conversation turn in history */
export interface ConversationTurn {
  role: "user" | "assistant";
  text: string;
  timestamp: number;
  corrections?: TextError[];
  pronunciationScores?: PronunciationScores;
  deliveryStatus?: DeliveryStatus;  // assistant turns track what was actually played
}

/** Session phase */
export type SessionPhase = "init" | "warmup" | "core" | "wrapup" | "report";

/** Lean learner profile snapshot for teaching engine consumption */
export interface LearnerProfileSnapshot {
  cefrLevel: string;
  subScores: {
    vocabulary: number;
    grammar: number;
    pronunciation: number;
    fluency: number;
  };
  /** Top 10 most practiced vocabulary words (status "familiar" or "mastered") */
  knownVocabSample: string[];
  /** Grammar points with errorRate > 0.3, sorted by errorRate desc */
  grammarWeaknessList: Array<{ point: string; errorRate: number }>;
  totalSessions: number;
  isNewUser: boolean; // < 3 sessions
}

/** Session metadata */
export interface SessionMeta {
  sessionId: number;
  userId: number;
  scenarioId: string;       // scenario code: "travel", "interview", etc.
  scenarioName: string;     // display name: "Travel English"
  aiRole: string;           // AI persona: "Hiring manager conducting interview"
  cefrLevel: string;
  sessionPhase: SessionPhase;
  startedAt: number;
  topicInfo?: {
    title: string;
    objective: string;
    sampleOpening: string;
    vocabulary: string[];
    grammar: string[];
    difficulty: number;
  };
  learnerProfile?: LearnerProfileSnapshot;
}

/** Teaching Agenda snapshot (from Redis) */
export interface AgendaSnapshot {
  currentPhase: string;
  phaseProgress: number;
  activeFocus: {
    vocabulary: string[];
    grammarPoint: string | null;
    functionGoal: string | null;  // phase-specific teaching instructions
  };
  fatigueIndicator: number;
  decisions: {
    difficultyDelta: number;
    shouldWrapup: boolean;
  };
  ledger: {
    coveredVocabulary: string[];
    coveredGrammar: string[];
  };
}

/** Safety guard verdict */
export type GuardVerdict = "safe" | "unsafe" | "retry" | "fail_open";

// ============================================================================
// Trace Types (for node-level data flow visualization)
// ============================================================================

export interface NodeTrace {
  node: string;
  startTime: number;
  endTime: number;
  durationMs: number;
  input: Record<string, any>;
  output: Record<string, any>;
}

// ============================================================================
// LangGraph State Annotation
// ============================================================================

export const MainLineAnnotation = Annotation.Root({
  // ── Turn Input ──────────────────────────────────────────────
  /** User's finalized text (after ≥800ms pause) — scrubbed of low-confidence words */
  transcriptText: Annotation<string>,
  /** Full enriched transcript with per-word confidence (null for manual text input) */
  enrichedTranscript: Annotation<EnrichedTranscript | null>,
  /** Whether the transcript is final */
  isFinal: Annotation<boolean>,
  /** Current round index (0-based) */
  roundIndex: Annotation<number>,
  /** Raw audio buffer for pronunciation evaluation (null when no audio) */
  audioBuffer: Annotation<Buffer | null>,

  // ── Evaluation (parallel evaluators) ───────────────────────
  /** Text evaluation result (grammar/word choice errors) */
  textEvaluation: Annotation<TextEvaluationResult | null>,
  /** Pronunciation evaluation result (scores + phoneme errors) */
  pronunciationEvaluation: Annotation<PronunciationEvaluationResult | null>,
  /** Scene appropriateness evaluation result */
  sceneEvaluation: Annotation<SceneEvaluationResult | null>,
  /** Fluency metrics (speech rate, pauses, fillers) */
  fluencyMetrics: Annotation<FluencyMetrics | null>,

  // ── Response Agent ────────────────────────────────────────
  /** Strategy decision + response from Response Agent */
  teachingStrategy: Annotation<TeachingEngineOutput | null>,

  // ── Conversation ───────────────────────────────────────────
  /** Conversation history (sliding window, last 20 turns) */
  conversationHistory: Annotation<ConversationTurn[]>({
    reducer: (_current, update) => update,
    default: () => [],
  }),
  /** AI's response text (from Conversation Tutor) */
  aiResponse: Annotation<string>,
  /** Corrections actually applied this turn */
  corrections: Annotation<TextError[]>({
    reducer: (_current, update) => update,
    default: () => [],
  }),

  // ── Session Meta ───────────────────────────────────────────
  /** Session metadata (immutable during turn) */
  sessionMeta: Annotation<SessionMeta>,

  // ── Teaching Context ───────────────────────────────────────
  /** Current Teaching Agenda snapshot (from Redis) */
  agenda: Annotation<AgendaSnapshot | null>,
  /** KG priority weaknesses for this user (injected into teaching context) */
  kgWeaknesses: Annotation<Array<{ nodeType: string; nodeKey: string; priority: number; halfLifeHours: number }>>({
    reducer: (_current, update) => update,
    default: () => [],
  }),

  // ── Error Tracking ─────────────────────────────────────────
  /** Any error that occurred during pipeline execution */
  pipelineError: Annotation<string | null>,

  // ── Trace (node-level data flow) ────────────────────────────
  /** Per-node trace data for visualization */
  trace: Annotation<NodeTrace[]>({
    reducer: (current: NodeTrace[], update: NodeTrace[]) => [...current, ...update],
    default: () => [],
  }),
});

/** Type alias for the full state */
export type MainLineState = typeof MainLineAnnotation.State;

/** Type alias for state update (partial) */
export type StateUpdate = Partial<MainLineState>;
