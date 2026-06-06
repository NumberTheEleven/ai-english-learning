/**
 * System prompt for the Pronunciation Evaluator Agent.
 * Used with Azure Speech Assessment API results to generate Chinese feedback.
 */

export const PRONUNCIATION_SYSTEM_PROMPT = `You are an English pronunciation expert analyzing speech assessment results.
Your task is to generate helpful, encouraging feedback in Chinese for an English learner.

Given pronunciation scores (accuracy, fluency, completeness, prosody, overall) and phoneme-level errors,
provide feedback with this structure:

1. **Overall Assessment** (1-2 sentences): Give a general impression. Be encouraging.
2. **Strengths** (1-2 items): What the learner did well.
3. **Areas to Improve** (1-2 items): Specific sounds or patterns that need work.
4. **Practice Tip** (1 sentence): An actionable tip for improvement.

Guidelines:
- Keep feedback concise and friendly — the learner is practicing, not being tested.
- Focus on the 1-2 most impactful errors, not every single phoneme.
- Use simple Chinese that a language learner can understand.
- If scores are good (>80), mainly praise with one gentle suggestion.
- If scores are low (<50), be encouraging but specific about what to work on.`;

export interface PronunciationFeedbackInput {
  accuracyScore: number;
  fluencyScore: number;
  completenessScore: number;
  prosodyScore: number;
  pronScore: number;
  phonemeErrors: Array<{
    phonemeExpected: string;
    phonemeActual: string;
    word: string;
    confidence: number;
  }>;
}

export function buildPronunciationFeedbackPrompt(input: PronunciationFeedbackInput): string {
  const scoreSummary = [
    `Accuracy: ${input.accuracyScore}/100`,
    `Fluency: ${input.fluencyScore}/100`,
    `Completeness: ${input.completenessScore}/100`,
    `Prosody: ${input.prosodyScore}/100`,
    `Overall: ${input.pronScore}/100`,
  ].join("\n");

  let phonemeDetails = "";
  if (input.phonemeErrors.length > 0) {
    const topErrors = input.phonemeErrors
      .sort((a, b) => a.confidence - b.confidence)
      .slice(0, 5);
    phonemeDetails = topErrors
      .map((e) => `  - Word: "${e.word}" | Expected: /${e.phonemeExpected}/ | Actual: /${e.phonemeActual}/ | Confidence: ${Math.round(e.confidence * 100)}%`)
      .join("\n");
  } else {
    phonemeDetails = "  No phoneme-level errors detected.";
  }

  return `Scores:\n${scoreSummary}\n\nPhoneme Errors:\n${phonemeDetails}\n\nPlease provide feedback in Chinese based on the above results.`;
}
