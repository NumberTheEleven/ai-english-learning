import type { JudgeResult, EvaluationCriterion } from "../types";
import type { LLMMessage } from "../../src/lib/adapters/types";
import { DeepSeekAdapter } from "../../src/lib/adapters/deepseek.adapter";
import { RUBRICS, buildJudgePrompt } from "./rubrics";
import { getConfig } from "../config";

/**
 * LLM-as-Judge: evaluates actual output against criteria using an LLM.
 */
export async function judge(
  caseId: string,
  criterion: EvaluationCriterion,
  actualOutput: string,
  context?: string
): Promise<JudgeResult> {
  const config = getConfig();
  const startTime = performance.now();

  const adapter = new DeepSeekAdapter({
    temperature: 0.0, // deterministic scoring
    maxTokens: 512,
  });

  const rubric = RUBRICS[criterion.dimension];
  const threshold = criterion.min_score ?? rubric.threshold;

  const prompt = buildJudgePrompt(
    criterion.dimension,
    actualOutput,
    criterion.description,
    context
  );

  const messages: LLMMessage[] = [
    { type: "system", content: "You are a precise evaluation judge. Respond only with valid JSON." },
    { type: "user", content: prompt },
  ];

  let score = 0;
  let reasoning = "";

  try {
    const result = await adapter.generate(messages);
    const parsed = parseJudgeResponse(result.content);
    score = parsed.score;
    reasoning = parsed.reasoning;
  } catch (err) {
    reasoning = `Judge LLM call failed: ${err instanceof Error ? err.message : String(err)}`;
    score = 1; // fail-safe: if judge crashes, mark as failed
  }

  const elapsed = performance.now() - startTime;

  return {
    case_id: caseId,
    dimension: criterion.dimension,
    score,
    reasoning,
    passed: score >= threshold,
    judge_model: config.judgeModel,
    judge_latency_ms: Math.round(elapsed),
  };
}

/**
 * Evaluate all criteria for a case.
 */
export async function judgeAll(
  caseId: string,
  criteria: EvaluationCriterion[],
  actualOutput: string,
  context?: string
): Promise<JudgeResult[]> {
  const results: JudgeResult[] = [];
  for (const criterion of criteria) {
    results.push(await judge(caseId, criterion, actualOutput, context));
  }
  return results;
}

function parseJudgeResponse(content: string): { score: number; reasoning: string } {
  try {
    // Try to extract JSON from the response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    const jsonStr = jsonMatch ? jsonMatch[0].trim() : content.trim();
    const parsed = JSON.parse(jsonStr);

    const score = typeof parsed.score === "number" ? Math.min(5, Math.max(1, parsed.score)) : 1;
    const reasoning = typeof parsed.reasoning === "string" ? parsed.reasoning : "No reasoning provided";

    return { score, reasoning };
  } catch {
    return { score: 1, reasoning: `Failed to parse judge response: ${content.slice(0, 200)}` };
  }
}
