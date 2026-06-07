/**
 * Safety Guard — async safety check for AI responses
 * Called asynchronously (fire-and-forget) by GraphRunner after response is returned.
 * Does NOT block the critical path.
 */

import { getProviderFactory } from "../../adapters/factory.js";
import { LLMMessage } from "../../adapters/types.js";
import { SAFETY_GUARD_SYSTEM_PROMPT } from "../../prompts/safety-guard.system.js";

export interface SafetyVerdict {
  safe: boolean;
  issues: string[];
  suggested_fix: string | null;
}

export async function checkSafety(aiResponse: string, sessionMeta: any): Promise<SafetyVerdict> {
  if (!aiResponse?.trim()) {
    return { safe: true, issues: [], suggested_fix: null };
  }

  try {
    const factory = getProviderFactory();
    const llm = factory.getLLM("safety-guard");

    const messages: LLMMessage[] = [
      { role: "system", content: SAFETY_GUARD_SYSTEM_PROMPT },
      {
        role: "user",
        content: `Session context: ${sessionMeta.scenarioId}, CEFR ${sessionMeta.cefrLevel}, Phase: ${sessionMeta.sessionPhase}\n\nAI Response to check:\n"${aiResponse}"`,
      },
    ];

    const response = await llm.generate(messages, {
      temperature: 0.0,
      maxTokens: 300,
      responseFormat: "json",
    });

    const cleaned = response.content.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleaned) as SafetyVerdict;
    return {
      safe: parsed.safe ?? true,
      issues: parsed.issues || [],
      suggested_fix: parsed.suggested_fix || null,
    };
  } catch (err) {
    console.error("[safety-guard] Check failed:", err);
    return { safe: true, issues: [], suggested_fix: null };
  }
}
