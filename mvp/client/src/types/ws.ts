export interface ConnectedMessage {
  type: "connected";
  sessionId: string;
  timestamp: number;
}

export interface TranscriptMessage {
  type: "transcript";
  text: string;
  isFinal: boolean;
  confidence: number;
  timestamp: number;
  role: "user" | "assistant";
}

export interface TTSStreamMessage {
  type: "tts_stream";
  data: string;
  sequenceNumber: number;
  isLast: boolean;
  timestamp: number;
}

export interface SessionEventMessage {
  type: "session_event";
  event: "phase_change" | "wrapup" | "session_end";
  data?: Record<string, unknown>;
  timestamp: number;
}

export interface ErrorMessage {
  type: "error";
  code: string;
  message: string;
  timestamp: number;
}

export interface PongMessage {
  type: "pong";
  timestamp: number;
}

export type ServerMessage =
  | ConnectedMessage
  | TranscriptMessage
  | TTSStreamMessage
  | SessionEventMessage
  | ErrorMessage
  | PongMessage;

export interface ClientAudioChunk {
  type: "audio_chunk";
  data: string;
  timestamp: number;
  sampleRate?: number;
}

export interface ClientBargeIn {
  type: "barge_in";
  timestamp: number;
  reason?: "user_speaking" | "manual_stop";
}

export interface ClientPing {
  type: "ping";
  timestamp: number;
}

export type ClientMessage = ClientAudioChunk | ClientBargeIn | ClientPing;
