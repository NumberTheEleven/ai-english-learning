import { Annotation } from "@langchain/langgraph";

// ─── Domain types ────────────────────────────────────────────────────────

export interface ConversationEntry {
  role: "user" | "assistant";
  text: string;
  timestamp: number;
}

export interface PronunciationScores {
  accuracyScore: number | null;
  fluencyScore: number | null;
  completenessScore: number | null;
  prosodyScore: number | null;
  pronScore: number | null;
}

export interface PhonemeError {
  phonemeExpected: string;
  phonemeActual: string;
  word: string;
  confidence: number;
}

export interface GrammarError {
  errorType: string;
  originalText: string;
  correctedText: string;
  explanationCn: string;
}

export interface ProfileFact {
  type: string;
  value: unknown;
  source: string;
  confidence: number;
}

// ─── LangGraph State ─────────────────────────────────────────────────────

export const LearnerState = Annotation.Root({
  sessionId: Annotation<string>,
  userId: Annotation<number>,

  // Session context
  currentMode: Annotation<"free_talk" | "pronunciation">,
  scenario: Annotation<string>,
  cefrLevel: Annotation<string>,

  // Current turn
  transcriptText: Annotation<string>,
  isFinalTranscript: Annotation<boolean>,

  // Conversation history (custom reducer: append, don't replace)
  conversationHistory: Annotation<ConversationEntry[]>({
    default: () => [],
    reducer: (current, update) => {
      // If update is empty, keep current; otherwise append
      if (update.length === 0) return current;
      // Deduplicate by timestamp to handle replays
      const existing = new Set(current.map((e) => e.timestamp));
      const newEntries = update.filter((e) => !existing.has(e.timestamp));
      return [...current, ...newEntries].slice(-50); // keep last 50 turns
    },
  }),

  // AI response
  aiResponseText: Annotation<string>,

  // Guard
  guardPassed: Annotation<boolean>,
  guardRetryCount: Annotation<number>,
  guardReason: Annotation<string>,

  // Pronunciation evaluation (async, may be null if not yet evaluated)
  pronunciationScores: Annotation<PronunciationScores | null>,
  phonemeErrors: Annotation<PhonemeError[]>,

  // Grammar evaluation (async)
  grammarErrors: Annotation<GrammarError[]>,

  // Learner profiling
  profileFacts: Annotation<Record<string, unknown>>,

  // Flow control
  error: Annotation<string | null>,
  sessionComplete: Annotation<boolean>,

  // Messages to send back to client
  messages: Annotation<string[]>({
    default: () => [],
    reducer: (_, update) => update,
  }),
});
