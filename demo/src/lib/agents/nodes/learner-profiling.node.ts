import type { RunnableConfig } from "@langchain/core/runnables";
import { PROFILING_SYSTEM_PROMPT, buildProfilingPrompt } from "../prompts/profiling.system";
import type { ConversationEntry } from "../state";
import { DeepSeekAdapter } from "@/lib/adapters/deepseek.adapter";

interface ProfilingInput {
  conversationHistory: ConversationEntry[];
  profileFacts: Record<string, unknown>;
  userId: number;
  sessionId: string;
}

interface ProfilingResult {
  knownVocab: string[];
  weakGrammar: Array<{ type: string; count: number }>;
  facts: Record<string, unknown>;
}

export async function learnerProfilingNode(
  state: ProfilingInput,
  _config?: RunnableConfig
) {
  const { conversationHistory, profileFacts, userId, sessionId } = state;

  // Extract all user transcripts for analysis
  const userTranscripts = conversationHistory
    .filter((e) => e.role === "user")
    .map((e) => e.text);

  if (userTranscripts.length < 3) {
    return {
      profileFacts: profileFacts ?? { knownVocab: [], weakGrammar: [], facts: {} },
    };
  }

  const existingProfile = {
    knownVocab: (profileFacts?.knownVocab as string[]) ?? [],
    weakGrammar: (profileFacts?.weakGrammar as Array<{ type: string; count: number }>) ?? [],
    facts: (profileFacts?.facts as Record<string, unknown>) ?? {},
  };

  const userPrompt = buildProfilingPrompt({
    conversationTranscripts: userTranscripts,
    existingProfile,
  });

  const messages = [
    { type: "system" as const, content: PROFILING_SYSTEM_PROMPT },
    { type: "user" as const, content: userPrompt },
  ];

  try {
    const llm = new DeepSeekAdapter({ temperature: 0.3, maxTokens: 1024 });
    const result = await llm.generateStructured<ProfilingResult>(messages, {
      knownVocab: "string[]",
      weakGrammar: "Array<{type: string, count: number}>",
      facts: "object",
    });

    // Merge extracted facts with existing
    const extracted = result.data;
    const mergedVocab = Array.from(
      new Set([...(existingProfile.knownVocab ?? []), ...(extracted.knownVocab ?? [])])
    ).slice(0, 50);

    const grammarMap = new Map<string, number>();
    for (const g of existingProfile.weakGrammar ?? []) {
      grammarMap.set(g.type, (grammarMap.get(g.type) ?? 0) + g.count);
    }
    for (const g of extracted.weakGrammar ?? []) {
      grammarMap.set(g.type, (grammarMap.get(g.type) ?? 0) + g.count);
    }
    const mergedGrammar = Array.from(grammarMap.entries()).map(([type, count]) => ({
      type,
      count,
    }));

    const mergedFacts = {
      ...(existingProfile.facts ?? {}),
      ...(extracted.facts ?? {}),
    };

    return {
      profileFacts: {
        knownVocab: mergedVocab,
        weakGrammar: mergedGrammar,
        facts: mergedFacts,
      },
    };
  } catch {
    return {
      profileFacts: profileFacts ?? { knownVocab: [], weakGrammar: [], facts: {} },
    };
  }
}
