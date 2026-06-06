/**
 * CEFR level definitions with vocabulary and grammar constraints
 * used to guide the Conversation Agent's response complexity.
 */

export interface CefrLevelDefinition {
  level: string;
  label: string;
  sentenceLength: string;
  grammarScope: string;
  vocabularyScope: string;
  additionalGuidance: string;
}

export const CEFR_LEVELS: Record<string, CefrLevelDefinition> = {
  A1: {
    level: "A1",
    label: "Beginner",
    sentenceLength: "3-7 words per sentence",
    grammarScope: "Present simple tense only. Basic subject-verb-object structure.",
    vocabularyScope:
      "Colors, numbers, family members, food, daily objects, common greetings, days of week, time expressions.",
    additionalGuidance:
      "Speak slowly and clearly. Use lots of repetition. Avoid any idioms or phrasal verbs.",
  },
  A2: {
    level: "A2",
    label: "Elementary",
    sentenceLength: "5-10 words per sentence",
    grammarScope:
      "Present simple and continuous. Simple past for common verbs. Future with 'going to'. Basic modal verbs (can, must, should).",
    vocabularyScope:
      "Everyday topics: shopping, travel, weather, hobbies, health, work. Common adjectives and adverbs.",
    additionalGuidance:
      "Use basic connectors (and, but, because, so). Introduce simple phrasal verbs carefully with context.",
  },
  B1: {
    level: "B1",
    label: "Intermediate",
    sentenceLength: "8-15 words per sentence",
    grammarScope:
      "All basic tenses (present, past, future). Present perfect. First conditional. Passive voice (simple). Common phrasal verbs.",
    vocabularyScope:
      "Work, education, technology, media, environment, culture, emotions. Express and support opinions.",
    additionalGuidance:
      "Use moderate connectors (however, therefore, although). Natural rhythm. Can address abstract topics at basic level.",
  },
  B2: {
    level: "B2",
    label: "Upper Intermediate",
    sentenceLength: "Natural-length sentences",
    grammarScope:
      "All major tenses including perfect forms. All conditionals. Passive voice. Reported speech. Modal perfects.",
    vocabularyScope:
      "Abstract topics, current affairs, specialized professional vocabulary. Idiomatic expressions and colloquialisms.",
    additionalGuidance:
      "Can use humor, irony, and cultural references. Challenge the learner with follow-up questions and nuance.",
  },
  C1: {
    level: "C1",
    label: "Advanced",
    sentenceLength: "Full natural speech",
    grammarScope:
      "Full grammatical range including subjunctive, inversion, cleft sentences. Precise and nuanced expression.",
    vocabularyScope:
      "Academic and professional discourse. Literary and rhetorical devices. Implicit meaning and nuance.",
    additionalGuidance:
      "Near-native fluency expected. Focus on precision, register, and stylistic appropriateness. Minimal simplification needed.",
  },
};

/**
 * Get the guideline string injected into the system prompt for a given CEFR level.
 */
export function getCefrGuideline(level: string): string {
  const def = CEFR_LEVELS[level] ?? CEFR_LEVELS["B1"];
  return [
    `Sentence length: ${def.sentenceLength}.`,
    `Grammar: ${def.grammarScope}.`,
    `Vocabulary: ${def.vocabularyScope}.`,
    def.additionalGuidance,
  ].join(" ");
}

export const DEFAULT_CEFR_LEVEL = "B1";
