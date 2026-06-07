/**
 * Text Evaluator Node
 * Analyzes user's spoken English text for grammar/word choice errors
 * Uses LLM with structured JSON output
 *
 * ASR Confidence integration:
 * - [uncertain:word] markers in transcriptText signal ASR errors to skip
 * - Medium-confidence words (0.3–0.7) are listed in prompt for LLM to be cautious
 */

import { getProviderFactory } from "../../adapters/factory.js";
import { LLMMessage } from "../../adapters/types.js";
import { MainLineState, TextEvaluationResult, TextError, StateUpdate } from "../state.js";
import { TEXT_EVALUATOR_SYSTEM_PROMPT } from "../../prompts/text-evaluator.system.js";
import { buildConfidenceNotes } from "../../pipeline/text-scrubber.js";

/**
 * Text Evaluator node — runs in parallel with Pronunciation Evaluator
 */
export async function textEvaluatorNode(state: MainLineState): Promise<StateUpdate> {
  const { transcriptText, enrichedTranscript, sessionMeta } = state;

  if (!transcriptText?.trim()) {
    return { textEvaluation: { errors: [] }, pipelineError: null };
  }

  try {
    const factory = getProviderFactory();
    const llm = factory.getLLM("text-evaluator");

    // Build user message with optional ASR confidence notes
    const confidenceNotes = buildConfidenceNotes(enrichedTranscript);
    const userContent = [
      `CEFR Level: ${sessionMeta.cefrLevel}`,
      `User said: "${transcriptText}"`,
      confidenceNotes, // empty string when no medium-confidence words
    ].filter(Boolean).join("\n\n");

    const messages: LLMMessage[] = [
      { role: "system", content: TEXT_EVALUATOR_SYSTEM_PROMPT },
      { role: "user", content: userContent },
    ];

    const response = await llm.generate(messages, {
      temperature: 0.1,
      maxTokens: 1000,
      responseFormat: "json",
    });

    const result = parseEvaluationResult(response.content);

    console.log(`[text-evaluator] Found ${result.errors.length} errors in round ${state.roundIndex}`);
    return { textEvaluation: result, pipelineError: null };
  } catch (err) {
    console.error("[text-evaluator] Error:", err);
    // Fail gracefully — no evaluation is better than wrong evaluation
    return {
      textEvaluation: { errors: [] },
      pipelineError: `text-evaluator: ${(err as Error).message}`,
    };
  }
}

/**
 * Parse LLM response into structured TextEvaluationResult
 */
function parseEvaluationResult(content: string): TextEvaluationResult {
  try {
    // Strip markdown fences if present
    const cleaned = content.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    if (!parsed.errors || !Array.isArray(parsed.errors)) {
      return { errors: [] };
    }

    // Validate and filter errors
    const errors: TextError[] = parsed.errors
      .filter((e: any) => e.type && e.original && e.correction)
      .slice(0, 5)
      .map((e: any) => ({
        type: e.type as TextError["type"],
        original: String(e.original),
        correction: String(e.correction),
        explanation_zh: String(e.explanation_zh || ""),
      }))
      .filter((e: TextError) =>
        ["grammar", "word_choice", "unnatural_expression", "collocation"].includes(e.type),
      );

    return { errors };
  } catch {
    console.error("[text-evaluator] Failed to parse LLM response:", content.slice(0, 200));
    return { errors: [] };
  }
}
