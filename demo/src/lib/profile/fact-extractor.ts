import { DeepSeekAdapter } from "@/lib/adapters/deepseek.adapter";
import { buildProfilingPrompt } from "@/lib/agents/prompts/profiling.system";
import type { LearnerFact } from "./profile-store";

export interface ExtractFactsInput {
  transcripts: string[];
  existingProfile: LearnerFact;
}

export async function extractFacts(input: ExtractFactsInput): Promise<Partial<LearnerFact>> {
  const adapter = new DeepSeekAdapter({ temperature: 0.3, maxTokens: 2048 });

  const prompt = buildProfilingPrompt({
    conversationTranscripts: input.transcripts,
    existingProfile: {
      knownVocab: input.existingProfile.knownVocab ?? [],
      weakGrammar: input.existingProfile.weakGrammar ?? [],
      facts: input.existingProfile.facts ?? {},
    },
  });

  try {
    const result = await adapter.generateStructured<Partial<LearnerFact>>(
      [
        { type: "system", content: "You are a learner profiling expert. Respond only with JSON." },
        { type: "user", content: prompt },
      ],
      {
        type: "object",
        properties: {
          knownVocab: { type: "array", items: { type: "string" } },
          weakGrammar: {
            type: "array",
            items: {
              type: "object",
              properties: {
                type: { type: "string" },
                count: { type: "number" },
              },
            },
          },
          facts: { type: "object" },
        },
      }
    );

    return result.data;
  } catch {
    // Return empty if extraction fails — don't block session completion
    return {};
  }
}
