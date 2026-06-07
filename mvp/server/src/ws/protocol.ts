import { z } from "zod";

/**
 * WebSocket Message Protocol — defines all message types between client and server
 */

// ============================================================================
// Client → Server Messages
// ============================================================================

export const AudioChunkMessage = z.object({
  type: z.literal("audio_chunk"),
  data: z.string(), // base64 encoded PCM
  timestamp: z.number(),
  sampleRate: z.number().optional(),
});

export const BargeInMessage = z.object({
  type: z.literal("barge_in"),
  timestamp: z.number(),
  reason: z.enum(["user_speaking", "manual_stop"]).optional(),
});

export const PingMessage = z.object({
  type: z.literal("ping"),
  timestamp: z.number(),
});

export type ClientMessage =
  | z.infer<typeof AudioChunkMessage>
  | z.infer<typeof BargeInMessage>
  | z.infer<typeof PingMessage>;

// ============================================================================
// Server → Client Messages
// ============================================================================

export const ConnectedMessage = z.object({
  type: z.literal("connected"),
  sessionId: z.string(),
  timestamp: z.number(),
});

export const TranscriptMessage = z.object({
  type: z.literal("transcript"),
  text: z.string(),
  isFinal: z.boolean(),
  confidence: z.number(),
  timestamp: z.number(),
  role: z.enum(["user", "assistant"]),
});

export const TTSStreamMessage = z.object({
  type: z.literal("tts_stream"),
  data: z.string(), // base64 encoded PCM
  sequenceNumber: z.number(),
  isLast: z.boolean(),
  timestamp: z.number(),
});

export const TTSInterruptedMessage = z.object({
  type: z.literal("tts_interrupted"),
  strategy: z.enum(["immediate", "wait", "finish"]),
  progressRatio: z.number(),
  timestamp: z.number(),
});

export function createTTSInterruptedMessage(
  strategy: "immediate" | "wait" | "finish",
  progressRatio: number
): z.infer<typeof TTSInterruptedMessage> {
  return {
    type: "tts_interrupted",
    strategy,
    progressRatio,
    timestamp: Date.now(),
  };
}

export const SessionEventMessage = z.object({
  type: z.literal("session_event"),
  event: z.enum(["phase_change", "wrapup", "session_end"]),
  data: z.record(z.any()).optional(),
  timestamp: z.number(),
});

export const ErrorMessage = z.object({
  type: z.literal("error"),
  code: z.string(),
  message: z.string(),
  timestamp: z.number(),
});

export const PongMessage = z.object({
  type: z.literal("pong"),
  timestamp: z.number(),
});

export type ServerMessage =
  | z.infer<typeof ConnectedMessage>
  | z.infer<typeof TranscriptMessage>
  | z.infer<typeof TTSStreamMessage>
  | z.infer<typeof TTSInterruptedMessage>
  | z.infer<typeof SessionEventMessage>
  | z.infer<typeof ErrorMessage>
  | z.infer<typeof PongMessage>;

// ============================================================================
// Helper Functions
// ============================================================================

export function createTranscriptMessage(
  text: string,
  isFinal: boolean,
  confidence: number,
  role: "user" | "assistant"
): z.infer<typeof TranscriptMessage> {
  return {
    type: "transcript",
    text,
    isFinal,
    confidence,
    timestamp: Date.now(),
    role,
  };
}

export function createTTSStreamMessage(
  data: Buffer,
  sequenceNumber: number,
  isLast: boolean
): z.infer<typeof TTSStreamMessage> {
  return {
    type: "tts_stream",
    data: data.toString("base64"),
    sequenceNumber,
    isLast,
    timestamp: Date.now(),
  };
}

export function createErrorMessage(code: string, message: string): z.infer<typeof ErrorMessage> {
  return {
    type: "error",
    code,
    message,
    timestamp: Date.now(),
  };
}

export function createSessionEventMessage(
  event: "phase_change" | "wrapup" | "session_end",
  data?: Record<string, any>
): z.infer<typeof SessionEventMessage> {
  return {
    type: "session_event",
    event,
    data,
    timestamp: Date.now(),
  };
}
