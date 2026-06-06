// ─── Streaming callbacks ──────────────────────────────────────────────────

export interface ASRStreamCallback {
  onInterimTranscript?: (text: string) => void;
  onFinalTranscript?: (text: string) => void;
  onError?: (error: Error) => void;
}

export interface TTSStreamCallback {
  onAudioChunk?: (chunk: ArrayBuffer) => void;
  onComplete?: () => void;
  onError?: (error: Error) => void;
}

export interface LLMStreamCallback {
  onToken?: (token: string) => void;
  onComplete?: (fullText: string) => void;
  onError?: (error: Error) => void;
}

// ─── ASR types ───────────────────────────────────────────────────────────

export interface ASRResult {
  transcript: string;
  isFinal: boolean;
  confidence: number;
  words?: Array<{
    word: string;
    start: number;
    end: number;
    confidence: number;
  }>;
}

export interface ASRConfig {
  language?: string;
  model?: string;
  interimResults?: boolean;
  encoding?: string;
  sampleRate?: number;
}

// ─── TTS types ───────────────────────────────────────────────────────────

export interface TTSConfig {
  voiceId?: string;
  speed?: "slowest" | "slow" | "normal" | "fast" | "fastest";
  language?: string;
  sampleRate?: number;
}

export interface TTSResult {
  audioData: ArrayBuffer;
  duration: number;
  format: string;
}

// ─── LLM types ───────────────────────────────────────────────────────────

export interface LLMMessage {
  type: "system" | "user" | "assistant";
  content: string;
  [key: string]: unknown;
}

export interface LLMConfig {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
}

export interface LLMResult {
  content: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

export interface StructuredLLMResult<T> {
  data: T;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

// ─── Pronunciation assessment types ──────────────────────────────────────

export interface PronunciationResult {
  accuracyScore: number;
  fluencyScore: number;
  completenessScore: number;
  prosodyScore: number;
  pronScore: number;
  words: Array<{
    word: string;
    accuracyScore: number;
    errorType: string;
    phonemes: Array<{
      phoneme: string;
      accuracyScore: number;
    }>;
  }>;
}

// ─── Grammar assessment types ────────────────────────────────────────────

export interface GrammarError {
  errorType: string;
  originalText: string;
  correctedText: string;
  explanationCn: string;
}

export interface GrammarResult {
  errors: GrammarError[];
  overallLevel: string;
  summary: string;
}

// ─── Guard types ─────────────────────────────────────────────────────────

export interface GuardResult {
  pass: boolean;
  reason: string;
  category: "hallucination" | "inappropriate" | "confusion" | "language_mismatch" | "off_topic" | "none";
}
