import type { InferSelectModel, InferInsertModel } from "drizzle-orm";
import {
  users,
  sessions,
  recordings,
  pronunciationScores,
  grammarErrors,
  learnerProfiles,
} from "@/db/schema";

// ─── Drizzle-inferred row types ────────────────────────────────────────

export type User = InferSelectModel<typeof users>;
export type NewUser = InferInsertModel<typeof users>;

export type Session = InferSelectModel<typeof sessions>;
export type NewSession = InferInsertModel<typeof sessions>;

export type Recording = InferSelectModel<typeof recordings>;
export type NewRecording = InferInsertModel<typeof recordings>;

export type PronunciationScore = InferSelectModel<typeof pronunciationScores>;
export type NewPronunciationScore = InferInsertModel<typeof pronunciationScores>;

export type GrammarErrorRow = InferSelectModel<typeof grammarErrors>;
export type NewGrammarErrorRow = InferInsertModel<typeof grammarErrors>;

export type LearnerProfile = InferSelectModel<typeof learnerProfiles>;
export type NewLearnerProfile = InferInsertModel<typeof learnerProfiles>;

// ─── Domain helper types ───────────────────────────────────────────────

export interface PhonemeError {
  phonemeExpected: string;
  phonemeActual: string;
  word: string;
  confidence: number;
}

export interface KnowledgeState {
  knownVocab: string[];
  weakGrammar: Array<{ type: string; count: number }>;
  facts: Record<string, unknown>;
}

// ─── Enum types ────────────────────────────────────────────────────────

export type GrammarErrorType =
  | "tense"
  | "article"
  | "preposition"
  | "subject_verb_agreement"
  | "plural"
  | "word_order"
  | "other";

export type SessionMode = "free_talk" | "pronunciation";

export type SessionStatus = "active" | "completed" | "aborted";

export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1";

export type Scenario = "ielts" | "toefl" | "business" | "daily" | "interview" | "custom";

export type AssessmentMode = "scripted" | "unscripted";
