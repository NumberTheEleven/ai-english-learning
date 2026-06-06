import type { RunnableConfig } from "@langchain/core/runnables";
import { GUARD_SYSTEM_PROMPT } from "../prompts/guard.system";
import { DeepSeekAdapter } from "@/lib/adapters/deepseek.adapter";

interface GuardInput {
  aiResponseText: string;
  transcriptText: string;
  guardRetryCount: number;
}

interface GuardResult {
  pass: boolean;
  reason: string;
  category: string;
}

export async function guardAgentNode(
  state: GuardInput,
  _config?: RunnableConfig
) {
  const { aiResponseText, guardRetryCount } = state;

  // If no AI response, skip guard
  if (!aiResponseText || aiResponseText.trim().length === 0) {
    return {
      guardPassed: true,
      guardReason: "empty response",
    };
  }

  // Build guard evaluation messages
  const guardMessages = [
    { type: "system" as const, content: GUARD_SYSTEM_PROMPT },
    {
      type: "user" as const,
      content: [
        "AI Response to review:",
        `"${aiResponseText}"`,
        "",
        "Original user transcript:",
        `"${state.transcriptText}"`,
      ].join("\n"),
    },
  ];

  // Call DeepSeek for safety check
  try {
    const llm = new DeepSeekAdapter({ temperature: 0.1, maxTokens: 256 });
    const result = await llm.generateStructured<GuardResult>(
      guardMessages,
      {
        pass: "boolean — true if safe, false if issue detected",
        reason: "string — explanation if issue found, empty if pass",
        category: "string — one of: none, hallucination, inappropriate, confusion, language_mismatch, off_topic",
      }
    );

    return {
      guardPassed: result.data.pass !== false,
      guardReason: result.data.reason ?? "",
      guardRetryCount: result.data.pass === false ? guardRetryCount + 1 : guardRetryCount,
    };
  } catch {
    // Fail-open for learning experience continuity
    return {
      guardPassed: true,
      guardReason: "guard check failed — fail-open",
    };
  }
}
