import type { RunnableConfig } from "@langchain/core/runnables";

interface SendResponseInput {
  transcriptText: string;
  isFinalTranscript: boolean;
  aiResponseText: string;
  sessionId: string;
}

export async function sendResponseNode(
  state: SendResponseInput,
  _config?: RunnableConfig
) {
  return {
    messages: [
      JSON.stringify({
        type: "ai_response",
        text: state.aiResponseText,
        timestamp: Date.now(),
      }),
    ],
  };
}
