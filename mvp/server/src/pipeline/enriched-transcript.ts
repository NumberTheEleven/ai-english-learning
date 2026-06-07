/**
 * EnrichedTranscript Builder
 *
 * Aggregates multiple finalized ASRTranscript chunks into a single
 * EnrichedTranscript with per-word confidence information.
 *
 * Called by ASRBridge after 800ms silence detection.
 */

import type { ASRTranscript, EnrichedTranscript, WordConfidence, ScrubConfig } from "../adapters/types.js";
import { DEFAULT_SCRUB_CONFIG } from "../adapters/types.js";

/**
 * Build an EnrichedTranscript from accumulated finalized ASRTranscript chunks.
 *
 * - If chunks carry `words[]`, use their per-word confidence
 * - If a chunk has no `words`, split its text by spaces and default each word to confidence=1.0
 * - overallConfidence = weighted average by word length (longer words weigh more)
 * - mediumConfidenceWords = words with confidence in [hardFilter, mediumThreshold) range
 */
export function buildEnrichedTranscript(
  transcripts: ASRTranscript[],
  config: ScrubConfig = DEFAULT_SCRUB_CONFIG,
): EnrichedTranscript {
  if (transcripts.length === 0) {
    return {
      text: "",
      words: [],
      overallConfidence: 1.0,
      mediumConfidenceWords: [],
      isFinal: true,
      timestamp: Date.now(),
    };
  }

  // 1. Concatenate text from all chunks
  const fullText = transcripts
    .map((t) => t.text.trim())
    .filter(Boolean)
    .join(" ");

  // 2. Merge per-word data from all chunks
  const allWords: WordConfidence[] = [];

  for (const transcript of transcripts) {
    if (transcript.words && transcript.words.length > 0) {
      // Chunk has per-word confidence — use it directly
      allWords.push(...transcript.words);
    } else if (transcript.text.trim()) {
      // Chunk has no per-word data — split text and default to confidence=1.0
      const chunkWords = transcript.text.trim().split(/\s+/);
      for (const word of chunkWords) {
        allWords.push({ word, confidence: 1.0 });
      }
    }
  }

  // 3. Calculate overallConfidence (weighted average by word length)
  const overallConfidence = calculateWeightedConfidence(allWords);

  // 4. Identify medium confidence words
  const mediumConfidenceWords: { word: string; confidence: number }[] = [];
  for (const w of allWords) {
    if (w.confidence >= config.hardFilterThreshold && w.confidence < config.mediumThreshold) {
      mediumConfidenceWords.push({ word: w.word, confidence: w.confidence });
    }
  }

  return {
    text: fullText,
    words: allWords,
    overallConfidence,
    mediumConfidenceWords,
    isFinal: true,
    timestamp: Date.now(),
  };
}

/**
 * Calculate weighted average confidence, weighted by word length.
 * Longer words (e.g., "accommodation") are more informative than short ones (e.g., "a").
 *
 * Returns 1.0 if no words present.
 */
export function calculateWeightedConfidence(words: WordConfidence[]): number {
  if (words.length === 0) return 1.0;

  let totalWeight = 0;
  let weightedSum = 0;

  for (const w of words) {
    // Weight = word length (minimum 1 to avoid zero-weight for empty strings)
    const weight = Math.max(w.word.length, 1);
    weightedSum += w.confidence * weight;
    totalWeight += weight;
  }

  return totalWeight > 0 ? weightedSum / totalWeight : 1.0;
}
