/**
 * Text Scrubber — Hard Filter
 *
 * Replaces extremely low-confidence words (< 0.3) with [uncertain:word] markers
 * so downstream LLM evaluators know not to correct them (they are likely ASR errors,
 * not user speaking errors).
 *
 * Called by GraphRunner before populating state.transcriptText.
 */

import type { EnrichedTranscript, ScrubConfig } from "../adapters/types.js";
import { DEFAULT_SCRUB_CONFIG } from "../adapters/types.js";

/**
 * Scrub an EnrichedTranscript into plain text with [uncertain:...] markers.
 *
 * Rules:
 * - confidence < hardFilterThreshold (0.3): replace with [uncertain:word]
 * - confidence >= hardFilterThreshold: keep original word
 *
 * Returns fallbackText when enriched is null (manual text input path).
 */
export function scrubTranscript(
  enriched: EnrichedTranscript | null,
  fallbackText?: string,
  config: ScrubConfig = DEFAULT_SCRUB_CONFIG,
): string {
  // Manual text input — no enrichment data available
  if (!enriched) {
    return fallbackText ?? "";
  }

  if (enriched.words.length === 0) {
    return enriched.text;
  }

  const scrubbedWords: string[] = [];

  for (const w of enriched.words) {
    if (w.confidence < config.hardFilterThreshold) {
      // Extremely low confidence — likely an ASR recognition error
      // Mark it so LLM knows to skip correction
      scrubbedWords.push(`[uncertain:${w.word}]`);
    } else {
      scrubbedWords.push(w.word);
    }
  }

  return scrubbedWords.join(" ");
}

/**
 * Build the ASR Confidence Notes section for text evaluator prompt.
 *
 * Lists medium-confidence words (0.3~0.7) that the LLM should NOT correct
 * (they may be ASR errors, not user mistakes).
 *
 * Returns empty string when no medium-confidence words exist.
 */
export function buildConfidenceNotes(
  enriched: EnrichedTranscript | null,
): string {
  if (!enriched || enriched.mediumConfidenceWords.length === 0) {
    return "";
  }

  const wordList = enriched.mediumConfidenceWords
    .map((w) => `"${w.word}" (${w.confidence.toFixed(2)})`)
    .join(", ");

  return [
    "## ASR Confidence Notes",
    `The following words have medium ASR confidence (0.3–0.7) and may be ASR recognition errors rather than user mistakes: ${wordList}.`,
    `Do NOT correct words marked as [uncertain:...] — these are almost certainly ASR recognition errors, not user speaking errors.`,
    `For medium-confidence words listed above, only correct them if the error is clearly a grammar/usage mistake that could not be explained by ASR misrecognition.`,
  ].join("\n");
}
