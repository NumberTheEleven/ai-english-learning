import { getGraph } from "./graph";

// ─── Public API types ────────────────────────────────────────────────────

export interface ConversationTurnInput {
  sessionId: string;
  userId: number;
  transcriptText: string;
  isFinalTranscript: boolean;
  currentMode: "free_talk" | "pronunciation";
  scenario: string;
  cefrLevel: string;
}

export interface ConversationTurnOutput {
  aiResponseText: string;
  messages: string[];
  error: string | null;
}

// ─── Orchestrator ────────────────────────────────────────────────────────

export async function runConversationTurn(
  input: ConversationTurnInput
): Promise<ConversationTurnOutput> {
  const graph = getGraph();
  const config = {
    configurable: {
      thread_id: input.sessionId,
    },
  };

  const initialState = {
    sessionId: input.sessionId,
    userId: input.userId,
    currentMode: input.currentMode,
    scenario: input.scenario,
    cefrLevel: input.cefrLevel,
    transcriptText: input.transcriptText,
    isFinalTranscript: input.isFinalTranscript,
    conversationHistory: [],
    aiResponseText: "",
    guardPassed: true,
    guardRetryCount: 0,
    guardReason: "",
    pronunciationScores: null,
    phonemeErrors: [],
    grammarErrors: [],
    profileFacts: {},
    error: null,
    sessionComplete: false,
    messages: [],
  };

  try {
    const result = await graph.invoke(initialState, config);

    return {
      aiResponseText: result.aiResponseText ?? "",
      messages: result.messages ?? [],
      error: result.error ?? null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error in conversation turn";
    return {
      aiResponseText: "I'm sorry, I had trouble processing that. Could you try again?",
      messages: [],
      error: message,
    };
  }
}

export async function completeSession(sessionId: string) {
  const graph = getGraph();
  const config = {
    configurable: {
      thread_id: sessionId,
    },
  };

  try {
    await graph.invoke(
      {
        sessionComplete: true,
        sessionId,
      },
      config
    );
  } catch (err) {
    console.error(`Failed to complete session ${sessionId}:`, err);
  }
}
