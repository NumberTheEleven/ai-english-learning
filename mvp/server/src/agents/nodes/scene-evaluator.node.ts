/**
 * Scene Evaluator Node
 * Assesses whether the student's response is appropriate for the current role-play scenario
 * Runs in parallel with Text Evaluator and Pronunciation Evaluator
 */

import { getProviderFactory } from "../../adapters/factory.js";
import { LLMMessage } from "../../adapters/types.js";
import { MainLineState, SceneEvaluationResult, StateUpdate } from "../state.js";
import { SCENE_EVALUATOR_SYSTEM_PROMPT } from "../../prompts/scene-evaluator.system.js";

export async function sceneEvaluatorNode(state: MainLineState): Promise<StateUpdate> {
  const { transcriptText, sessionMeta, conversationHistory } = state;

  if (!transcriptText?.trim()) {
    return { sceneEvaluation: { isAppropriate: true, score: 1.0, issues: [], suggestion: null } };
  }

  try {
    const factory = getProviderFactory();
    const llm = factory.getLLM("scene-evaluator");

    const userContent = [
      `Scenario: ${sessionMeta.scenarioName}`,
      `AI Role: ${sessionMeta.aiRole}`,
      `CEFR Level: ${sessionMeta.cefrLevel}`,
      `Student said: "${transcriptText}"`,
      conversationHistory.length > 0
        ? `Previous exchange: ${conversationHistory.slice(-2).map(t => `${t.role}: ${t.text}`).join(" | ")}`
        : "",
    ].filter(Boolean).join("\n\n");

    const messages: LLMMessage[] = [
      { role: "system", content: SCENE_EVALUATOR_SYSTEM_PROMPT },
      { role: "user", content: userContent },
    ];

    const response = await llm.generate(messages, {
      temperature: 0.1,
      maxTokens: 500,
      responseFormat: "json",
    });

    const result = parseSceneOutput(response.content);

    if (result.issues.length > 0) {
      console.log(`[scene-evaluator] ${result.issues.length} issue(s) found in round ${state.roundIndex}`);
    }
    return { sceneEvaluation: result, pipelineError: null };
  } catch (err) {
    console.error("[scene-evaluator] Error:", err);
    return {
      sceneEvaluation: { isAppropriate: true, score: 1.0, issues: [], suggestion: null },
      pipelineError: `scene-evaluator: ${(err as Error).message}`,
    };
  }
}

function parseSceneOutput(content: string): SceneEvaluationResult {
  try {
    const cleaned = content.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    return {
      isAppropriate: parsed.isAppropriate ?? true,
      score: typeof parsed.score === "number" ? Math.max(0, Math.min(1, parsed.score)) : 1.0,
      issues: Array.isArray(parsed.issues) ? parsed.issues.map((i: any) => ({
        type: ["role_break", "topic_drift", "register_mismatch", "task_incomplete"].includes(i.type)
          ? i.type : "topic_drift",
        description: String(i.description || ""),
        severity: ["minor", "moderate", "major"].includes(i.severity) ? i.severity : "minor",
      })) : [],
      suggestion: parsed.suggestion || null,
    };
  } catch {
    console.error("[scene-evaluator] Failed to parse LLM response:", content.slice(0, 200));
    return { isAppropriate: true, score: 1.0, issues: [], suggestion: null };
  }
}
