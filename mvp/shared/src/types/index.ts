/**
 * Shared types for MVP v3.0
 * Re-exported from sub-modules as they are created.
 */

// CEFR proficiency levels
export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

// Scenario types
export type ScenarioId =
  | "ielts-part2"
  | "toefl-independent"
  | "daily-english"
  | "travel"
  | "business"
  | "interview";

// Teaching strategies (v3.0 MVP)
export type TeachingStrategy =
  | "answer_question"
  | "active_correction"
  | "expression_upgrade"
  | "follow_up_question";

// Session phases
export type SessionPhase =
  | "init"
  | "warmup"
  | "core"
  | "wrapup"
  | "report";

// WebSocket message types (Phase 4 will expand these)
export type WsMessageType =
  | "audio_chunk"
  | "barge_in"
  | "transcript"
  | "tts_stream"
  | "session_event"
  | "error";
