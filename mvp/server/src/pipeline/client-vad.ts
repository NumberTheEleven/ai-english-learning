/**
 * Client VAD Protocol
 * Defines the server-side interface for client VAD events
 * The actual VAD runs in the browser (Web Audio API)
 */

export interface VADEvent {
  type: "speech_start" | "speech_end";
  timestamp: number;
  rmsLevel?: number; // RMS audio level from client
}

/** VAD configuration sent to client on connection */
export interface VADConfig {
  rmsThreshold: number; // Default: 0.02
  minSpeechMs: number; // Default: 150ms (debounce)
  minSilenceMs: number; // Default: 300ms
  enabled: boolean;
}

export function getDefaultVADConfig(): VADConfig {
  return {
    rmsThreshold: 0.02,
    minSpeechMs: 150,
    minSilenceMs: 300,
    enabled: true,
  };
}

/**
 * Process VAD event and determine if barge-in should trigger
 */
export function processVADEvent(event: VADEvent, isAIPlaying: boolean): boolean {
  // Only trigger barge-in if AI is currently playing audio
  if (!isAIPlaying) return false;
  // Speech start while AI is playing → potential barge-in
  return event.type === "speech_start";
}
