import { scoreToCefr } from "./cefr.js";
import type { CefrLevel } from "./cefr.js";

export interface DimensionScores {
  grammar: number;
  vocabulary: number;
  pronunciation: number;
  fluency: number;
}

export interface AbilityScore {
  overall: number;
  grammar: number;
  vocabulary: number;
  pronunciation: number;
  fluency: number;
  cefrLevel: CefrLevel;
  confidence: number;
  assessedAt: number;
  rounds: number;
}

const WEIGHTS = {
  grammar: 0.3,
  vocabulary: 0.25,
  pronunciation: 0.25,
  fluency: 0.2,
} as const;

export function computeOverall(scores: DimensionScores): number {
  const raw =
    scores.grammar * WEIGHTS.grammar +
    scores.vocabulary * WEIGHTS.vocabulary +
    scores.pronunciation * WEIGHTS.pronunciation +
    scores.fluency * WEIGHTS.fluency;
  return Math.max(0, Math.min(1000, Math.round(raw)));
}

function clampScore(v: number): number {
  return Math.max(0, Math.min(1000, Math.round(v)));
}

export function createAbilityScore(
  scores: DimensionScores,
  confidence: number,
  rounds: number,
): AbilityScore {
  const overall = computeOverall(scores);
  return {
    overall,
    grammar: clampScore(scores.grammar),
    vocabulary: clampScore(scores.vocabulary),
    pronunciation: clampScore(scores.pronunciation),
    fluency: clampScore(scores.fluency),
    cefrLevel: scoreToCefr(overall),
    confidence,
    assessedAt: Date.now(),
    rounds,
  };
}

export function defaultTextModeScores(
  grammar: number,
  vocabulary: number,
): DimensionScores {
  return {
    grammar: clampScore(grammar),
    vocabulary: clampScore(vocabulary),
    pronunciation: 300,
    fluency: 300,
  };
}

export function grammarScoreFromErrors(
  errorCount: number,
  textLength: number,
): number {
  if (textLength === 0) return 300;
  const errorRate = errorCount / textLength;
  if (errorRate === 0) return 900;
  if (errorRate < 0.02) return 700;
  if (errorRate < 0.05) return 500;
  if (errorRate < 0.1) return 300;
  return 150;
}

export function vocabularyScoreFromDiversity(
  uniqueWords: number,
  totalWords: number,
): number {
  if (totalWords < 3) return 300;
  const ratio = uniqueWords / totalWords;
  if (ratio > 0.85) return 800;
  if (ratio > 0.7) return 600;
  if (ratio > 0.55) return 450;
  if (ratio > 0.4) return 300;
  return 150;
}
