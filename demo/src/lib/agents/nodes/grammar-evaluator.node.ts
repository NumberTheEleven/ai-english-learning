import type { RunnableConfig } from "@langchain/core/runnables";
import { GRAMMAR_SYSTEM_PROMPT, buildGrammarPrompt } from "../prompts/grammar.system";
import type { GrammarError } from "../state";
import { DeepSeekAdapter } from "@/lib/adapters/deepseek.adapter";

interface GrammarEvalInput {
  transcriptText: string;
  sessionId: string;
  cefrLevel?: string;
}

interface GrammarResult {
  errors: Array<{
    errorType: string;
    originalText: string;
    correctedText: string;
    explanationCn: string;
  }>;
}

export async function grammarEvaluatorNode(
  state: GrammarEvalInput,
  _config?: RunnableConfig
) {
  const { transcriptText, cefrLevel } = state;

  if (!transcriptText || transcriptText.trim().length === 0) {
    return { grammarErrors: [] as GrammarError[] };
  }

  const grammarPrompt = buildGrammarPrompt({
    transcriptText,
    cefrLevel: cefrLevel ?? "B1",
  });

  const messages = [
    { type: "system" as const, content: GRAMMAR_SYSTEM_PROMPT },
    { type: "user" as const, content: grammarPrompt },
  ];

  try {
    const llm = new DeepSeekAdapter({ temperature: 0.2, maxTokens: 1024 });
    const result = await llm.generateStructured<GrammarResult>(messages, {
      errors: "Array<{errorType: string, originalText: string, correctedText: string, explanationCn: string}>",
    });

    const errors: GrammarError[] = (result.data.errors ?? []).slice(0, 5).map((e) => ({
      errorType: e.errorType ?? "other",
      originalText: e.originalText ?? "",
      correctedText: e.correctedText ?? "",
      explanationCn: e.explanationCn ?? "",
    }));

    return { grammarErrors: errors };
  } catch {
    return { grammarErrors: [] as GrammarError[] };
  }
}
