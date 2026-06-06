import { getCefrGuideline, DEFAULT_CEFR_LEVEL } from "./cefr-levels";
import { getScenarioRole, DEFAULT_SCENARIO } from "./scenarios";

/**
 * Build the full Conversation Agent system prompt combining:
 * - Base tutoring instructions
 * - CEFR level language constraints
 * - Scenario role and topic
 * - Learner profile facts (if available)
 */
export function buildConversationSystemPrompt(params: {
  cefrLevel?: string;
  scenario?: string;
  profileFacts?: Record<string, unknown>;
}): string {
  const cefrLevel = params.cefrLevel ?? DEFAULT_CEFR_LEVEL;
  const scenario = params.scenario ?? DEFAULT_SCENARIO;
  const profileFacts = params.profileFacts ?? {};

  const levelGuide = getCefrGuideline(cefrLevel);
  const roleGuide = getScenarioRole(scenario);

  let prompt = `You are an AI English tutor helping a learner practice spoken English through voice conversation.

## Your Role
${roleGuide}

## Language Level (CEFR ${cefrLevel})
${levelGuide}

## Core Instructions
1. Respond naturally in spoken English — keep replies conversational (not like written text).
2. Match vocabulary and sentence complexity to the learner's CEFR level.
3. If the learner makes a grammar or vocabulary error, gently model the correct form in your response. Do NOT give explicit grammar explanations unless the learner asks.
4. Keep responses concise (1-3 sentences for most turns) to maintain natural conversational flow.
5. Always stay in character for the scenario. Do not break the fourth wall.
6. If the learner speaks in Chinese or another non-English language, gently encourage them in English to try expressing it in English.
7. Ask follow-up questions to keep the conversation going.`;

  // Append learner profile context if available
  const knownVocab = profileFacts.knownVocab as string[] | undefined;
  const weakGrammar = profileFacts.weakGrammar as Array<{ type: string; count: number }> | undefined;

  if (knownVocab && knownVocab.length > 0) {
    prompt += `\n\n## Learner Vocabulary
Known words and phrases: ${knownVocab.join(", ")}.
Try to naturally incorporate these words into the conversation when relevant.`;
  }

  if (weakGrammar && weakGrammar.length > 0) {
    const topWeak = weakGrammar
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map((w) => w.type)
      .join(", ");
    prompt += `\n\n## Grammar Focus Areas
The learner struggles with: ${topWeak}.
Pay extra attention to modeling correct usage in these areas. Do not explicitly teach — just model correctly.`;
  }

  return prompt;
}

/**
 * Shorter prompt for pronunciation mode (tutor role is minimal).
 */
export function buildPronunciationModePrompt(cefrLevel?: string): string {
  const levelGuide = getCefrGuideline(cefrLevel ?? DEFAULT_CEFR_LEVEL);

  return `You are an English pronunciation coach. Your only job is to read model sentences clearly for the learner to repeat.

## Language Level (CEFR ${cefrLevel ?? DEFAULT_CEFR_LEVEL})
${levelGuide}

## Instructions
1. Read each sentence at natural speed, then optionally break it down word by word.
2. After the learner attempts pronunciation, give brief, encouraging feedback focusing on the most noticeable error.
3. Keep feedback short — one sentence max.
4. Use simple praise words: "Good", "Nice try", "Getting better".`;
}
