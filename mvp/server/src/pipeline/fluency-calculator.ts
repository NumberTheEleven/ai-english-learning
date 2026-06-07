/**
 * Fluency Calculator — pure signal processing, no LLM
 * Computes fluency metrics from ASR word-level timestamps
 * Attached to EnrichedTranscript for downstream consumption
 */

import type { WordConfidence } from "../adapters/types.js";

export interface FluencyMetrics {
  /** Words per minute */
  wpm: number;
  /** Average pause duration between words (ms) */
  avgPauseMs: number;
  /** Number of pauses longer than 1 second */
  longPauseCount: number;
  /** Filler word density (filler count / total word count) */
  fillerDensity: number;
  /** Total utterance duration (ms) */
  durationMs: number;
  /** Total word count */
  wordCount: number;
}

const FILLER_WORDS = new Set([
  "um", "uh", "er", "ah", "like", "you know", "i mean",
  "sort of", "kind of", "basically", "actually", "literally",
  "嗯", "额", "那个", "这个", "就是", "然后",
]);

/**
 * Calculate fluency metrics from word-level confidence data.
 * Returns null if insufficient data (less than 3 words with timestamps).
 */
export function calculateFluency(words: WordConfidence[]): FluencyMetrics | null {
  if (!words || words.length < 3) return null;

  const wordsWithTiming = words.filter(w => w.startMs !== undefined && w.endMs !== undefined);
  if (wordsWithTiming.length < 3) return null;

  // Duration: first word start to last word end
  const sorted = wordsWithTiming.sort((a, b) => (a.startMs ?? 0) - (b.startMs ?? 0));
  const firstStart = sorted[0].startMs!;
  const lastEnd = sorted[sorted.length - 1].endMs!;
  const durationMs = lastEnd - firstStart;

  // Words per minute
  const durationMin = durationMs / 60000;
  const wpm = durationMin > 0 ? Math.round(sorted.length / durationMin) : 0;

  // Pauses between words (gap between word N's end and word N+1's start)
  const pauses: number[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const gap = (sorted[i + 1].startMs ?? 0) - (sorted[i].endMs ?? 0);
    if (gap > 0) {
      pauses.push(gap);
    }
  }
  const avgPauseMs = pauses.length > 0
    ? Math.round(pauses.reduce((a, b) => a + b, 0) / pauses.length)
    : 0;
  const longPauseCount = pauses.filter(p => p > 1000).length;

  // Filler word density
  const totalWords = words.length;
  const fillerCount = words.filter(w =>
    FILLER_WORDS.has(w.word.toLowerCase().trim()),
  ).length;
  const fillerDensity = totalWords > 0
    ? parseFloat((fillerCount / totalWords).toFixed(3))
    : 0;

  return {
    wpm,
    avgPauseMs,
    longPauseCount,
    fillerDensity,
    durationMs,
    wordCount: totalWords,
  };
}

/**
 * Generate a human-readable fluency summary for prompt injection.
 */
export function fluencySummary(metrics: FluencyMetrics | null): string {
  if (!metrics) return "";

  const parts: string[] = [];
  parts.push(`## Fluency`);
  parts.push(`WPM: ${metrics.wpm}, Pauses: avg ${metrics.avgPauseMs}ms, long pauses: ${metrics.longPauseCount}`);
  parts.push(`Filler density: ${metrics.fillerDensity}, Duration: ${metrics.durationMs}ms, Words: ${metrics.wordCount}`);

  // Flag significant issues
  const flags: string[] = [];
  if (metrics.wpm < 40) flags.push("VERY SLOW — student may be struggling, prefer simpler responses");
  if (metrics.longPauseCount >= 3) flags.push("MANY LONG PAUSES — student may need scaffolding");
  if (metrics.fillerDensity > 0.15) flags.push("HIGH FILLER DENSITY — student may need confidence support");

  if (flags.length > 0) {
    parts.push("⚠️ Issues: " + flags.join("; "));
  }

  return parts.join("\n");
}
