import type { RunnableConfig } from "@langchain/core/runnables";

interface OrchestratorInput {
  transcriptText: string;
  isFinalTranscript: boolean;
  sessionComplete: boolean;
}

export async function orchestratorNode(
  state: OrchestratorInput,
  _config?: RunnableConfig
) {
  const { transcriptText, isFinalTranscript, sessionComplete } = state;

  // Normalize transcript
  const normalized = transcriptText?.trim() ?? "";

  return {
    transcriptText: normalized,
    isFinalTranscript,
    sessionComplete,
    aiResponseText: "",
    error: null,
  };
}
