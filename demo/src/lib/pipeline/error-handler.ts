/**
 * Graceful degradation and error recovery for the voice pipeline.
 */

export type PipelineStage =
  | "asr"
  | "llm_conversation"
  | "llm_evaluation"
  | "tts"
  | "guard"
  | "profiling";

export interface PipelineError {
  stage: PipelineStage;
  message: string;
  retryable: boolean;
  fallbackMessage: string;
}

/**
 * Standard fallback messages for each pipeline stage failure.
 */
const FALLBACK_MESSAGES: Record<PipelineStage, string> = {
  asr: "语音识别服务暂时不可用，请稍后重试。",
  llm_conversation: "AI 回复生成超时，请重试。",
  llm_evaluation: "评估服务暂时不可用，将在稍后重试。",
  tts: "语音合成失败，请查看文字回复。",
  guard: "安全检测跳过。",
  profiling: "学习画像更新将在下次会话时重试。",
};

/**
 * User-facing fallback response for when Conversation Agent fails.
 */
const CONVERSATION_FALLBACKS = [
  "I'm sorry, I had trouble processing that. Could you say it again?",
  "Let me think about that for a moment. Can you repeat your question?",
  "I didn't quite catch that. Could you try speaking a bit slower?",
];

let fallbackIndex = 0;

/**
 * Create a pipeline error with stage-appropriate fallback message.
 */
export function createPipelineError(
  stage: PipelineStage,
  message: string,
  retryable = true
): PipelineError {
  return {
    stage,
    message,
    retryable,
    fallbackMessage: FALLBACK_MESSAGES[stage],
  };
}

/**
 * Get a rotating fallback conversation response.
 */
export function getConversationFallback(): string {
  const fallback = CONVERSATION_FALLBACKS[fallbackIndex % CONVERSATION_FALLBACKS.length];
  fallbackIndex++;
  return fallback;
}

/**
 * Determine retry strategy based on attempt count.
 * Returns null if we should stop retrying.
 */
export function getRetryDelay(attempt: number): number | null {
  if (attempt >= 3) return null; // max 3 attempts
  const delays = [1000, 3000, 5000]; // 1s, 3s, 5s
  return delays[attempt] ?? null;
}

/**
 * Safe JSON parse with fallback.
 */
export function safeJsonParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}
