import type { RunnableConfig } from "@langchain/core/runnables";
import { buildPronunciationFeedbackPrompt } from "../prompts/pronunciation.system";
import type { PhonemeError, PronunciationScores } from "../state";

interface PronunciationEvalInput {
  transcriptText: string;
  sessionId: string;
  pronunciationScores?: PronunciationScores | null;
  phonemeErrors?: PhonemeError[];
}

export async function pronunciationEvaluatorNode(
  state: PronunciationEvalInput,
  _config?: RunnableConfig
) {
  const { transcriptText, pronunciationScores, phonemeErrors } = state;

  if (!transcriptText || transcriptText.trim().length === 0) {
    return {
      pronunciationScores: null,
      phonemeErrors: [],
    };
  }

  // If Azure scores are already populated, build feedback prompt
  if (pronunciationScores?.pronScore != null) {
    const feedbackPrompt = buildPronunciationFeedbackPrompt({
      accuracyScore: pronunciationScores.accuracyScore ?? 0,
      fluencyScore: pronunciationScores.fluencyScore ?? 0,
      completenessScore: pronunciationScores.completenessScore ?? 0,
      prosodyScore: pronunciationScores.prosodyScore ?? 0,
      pronScore: pronunciationScores.pronScore ?? 0,
      phonemeErrors: phonemeErrors ?? [],
    });

    return {
      pronunciationFeedbackPrompt: feedbackPrompt,
    };
  }

  // STUB: No Azure assessment yet — pass through
  return {
    pronunciationScores: pronunciationScores ?? null,
    phonemeErrors: phonemeErrors ?? [],
  };
}
