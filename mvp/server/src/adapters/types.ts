/**
 * Provider interfaces for multi-vendor abstraction
 */

// ============================================================================
// LLM Provider Interface
// ============================================================================

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model: string;
}

export interface LLMStreamChunk {
  delta: string;
  done: boolean;
}

export interface LLMGenerateOptions {
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  stop?: string[];
  responseFormat?: "text" | "json";
}

// ============================================================================
// ASR Provider
// ============================================================================

export interface ASRConfig {
  sampleRate: number;
  language: string;
  interimResults: boolean;
  /** Endpointing pause in ms (for code-switching, Deepgram recommends 100) */
  endpointing?: number;
}

/**
 * Per-word confidence from ASR provider
 * Each word in a finalized transcript has an independent confidence score
 */
export interface WordConfidence {
  word: string;        // Original recognized word
  confidence: number;  // 0.0 ~ 1.0
  startMs?: number;    // Word start time in audio
  endMs?: number;      // Word end time in audio
}

export interface ASRTranscript {
  text: string;
  isFinal: boolean;
  confidence: number;
  timestamp: number;
  /** Per-word confidence (optional — available when ASR provider supports it) */
  words?: WordConfidence[];
}

/**
 * Enriched transcript carrying full confidence information
 * Built by aggregating multiple finalized ASRTranscript chunks
 */
export interface EnrichedTranscript {
  /** Complete text (all chunks concatenated) */
  text: string;
  /** Per-word confidence from all chunks */
  words: WordConfidence[];
  /** Weighted average confidence (by word length) */
  overallConfidence: number;
  /** Words with confidence in 0.3~0.7 range (ASR may be uncertain) */
  mediumConfidenceWords: { word: string; confidence: number }[];
  /** Whether this is a final transcript */
  isFinal: boolean;
  /** Timestamp when the transcript was built */
  timestamp: number;
  /** Accumulated raw audio buffer for this utterance (null when not available) */
  audioBuffer?: Buffer;
}

/**
 * Configuration for text scrubber thresholds
 */
export interface ScrubConfig {
  /** Words below this threshold are replaced with [uncertain:word] (default: 0.3) */
  hardFilterThreshold: number;
  /** Words below this threshold (but above hardFilter) are flagged as medium confidence (default: 0.7) */
  mediumThreshold: number;
}

export const DEFAULT_SCRUB_CONFIG: ScrubConfig = {
  hardFilterThreshold: 0.3,
  mediumThreshold: 0.7,
};

export interface ASRProvider {
  name: string;

  /**
   * Start streaming ASR session
   */
  startSession(config: ASRConfig): Promise<void>;

  /**
   * Send audio chunk (PCM format)
   */
  sendAudio(audioChunk: Buffer): void;

  /**
   * Listen for transcript events
   */
  onTranscript(callback: (transcript: ASRTranscript) => void): void;

  /**
   * End session
   */
  endSession(): Promise<void>;
}

// ============================================================================
// TTS Provider
// ============================================================================

export interface TTSConfig {
  voice: string;
  sampleRate: number;
  format: "pcm" | "mp3" | "wav";
}

export interface TTSProvider {
  name: string;

  /**
   * Synthesize text to audio
   */
  synthesize(text: string, config: TTSConfig): Promise<Buffer>;

  /**
   * Stream audio chunks as they're generated
   */
  stream(text: string, config: TTSConfig): AsyncGenerator<Buffer>;
}

// ============================================================================
// Pronunciation Provider
// ============================================================================

export interface PronunciationConfig {
  language: string;
  referenceText?: string;
}

export interface PhonemeError {
  phoneme: string;
  expected: string;
  actual: string;
  confidence: number;
  position: number;
}

export interface PronunciationScores {
  accuracy: number;
  fluency: number;
  completeness: number;
  prosody: number;
  overall: number;
}

export interface PronunciationResult {
  scores: PronunciationScores;
  phonemeErrors: PhonemeError[];
  duration: number; // seconds
}

export interface PronunciationProvider {
  name: string;

  /**
   * Evaluate pronunciation from audio
   */
  evaluate(audioBuffer: Buffer, config: PronunciationConfig): Promise<PronunciationResult>;
}

// ============================================================================
// Agent Model Mapping
// ============================================================================

/**
 * Agent 名称映射
 * 定义系统中所有 Agent 的类型
 */
export type AgentModelMapping = {
  "conversation-tutor": string;
  "teaching-engine": string;
  "text-evaluator": string;
  "safety-guard": string;
  "teaching-strategist": string;
  "response-agent": string;
  "scene-evaluator": string;
};
