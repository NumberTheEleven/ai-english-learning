/**
 * Pronunciation Evaluator Node
 * Evaluates pronunciation from audio using the configured PronunciationProvider.
 *
 * Runs in parallel with text-evaluator so it does NOT add latency to the pipeline.
 * Returns null gracefully when no audio buffer is available (e.g., manual text input).
 */

import { getProviderFactory } from "../../adapters/factory.js";
import { MainLineState, PronunciationEvaluationResult, StateUpdate } from "../state.js";

export async function pronunciationEvaluatorNode(state: MainLineState): Promise<StateUpdate> {
  if (!state.audioBuffer || !state.transcriptText) {
    return {
      pronunciationEvaluation: null,
      pipelineError: null,
    };
  }

  try {
    const result = await evaluatePronunciation(state.audioBuffer, state.transcriptText);
    return {
      pronunciationEvaluation: result,
      pipelineError: null,
    };
  } catch (err) {
    console.error("[pronunciation-evaluator] Error:", err);
    return {
      pronunciationEvaluation: null,
      pipelineError: null,
    };
  }
}

/**
 * Evaluate pronunciation from audio buffer
 * Uses the configured PronunciationProvider (Azure or Tencent SOE)
 */
export async function evaluatePronunciation(
  audioBuffer: Buffer,
  referenceText: string,
): Promise<PronunciationEvaluationResult | null> {
  try {
    const factory = getProviderFactory();
    const pronunciation = factory.getPronunciation();

    const result = await pronunciation.evaluate(audioBuffer, {
      language: "en-US",
      referenceText,
    });

    return {
      scores: result.scores,
      phonemeErrors: result.phonemeErrors,
      duration: result.duration,
    };
  } catch (err) {
    console.error("[pronunciation-evaluator] Evaluation failed:", err);
    return null;
  }
}
