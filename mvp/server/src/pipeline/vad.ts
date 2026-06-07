/**
 * Server-side VAD (Voice Activity Detection)
 * Lightweight RMS-based speech detection for barge-in during TTS playback.
 * Runs on the server using base64-decoded Int16 PCM at 16kHz from the client.
 */

export interface VADConfig {
  rmsThreshold: number;   // default 0.02
  minSpeechMs: number;    // default 200
}

export interface VADState {
  isSpeaking: boolean;
  speechStartTime: number | null;
  rmsHistory: number[];
}

const MAX_HISTORY = 50; // sliding window size for RMS history

export function getDefaultServerVADConfig(): VADConfig {
  return {
    rmsThreshold: 0.02,
    minSpeechMs: 200,
  };
}

export function createVADState(): VADState {
  return {
    isSpeaking: false,
    speechStartTime: null,
    rmsHistory: [],
  };
}

/**
 * Calculate RMS (Root Mean Square) from Int16 PCM samples.
 * Normalizes to [-1, 1] range before computing RMS.
 */
export function calculateRMS(samples: Int16Array): number {
  if (samples.length === 0) return 0;

  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const normalized = samples[i] / 32768;
    sum += normalized * normalized;
  }
  return Math.sqrt(sum / samples.length);
}

/**
 * Decode a base64 audio chunk and calculate its RMS level.
 */
export function rmsFromBase64(base64Audio: string): number {
  const buffer = Buffer.from(base64Audio, "base64");
  const samples = new Int16Array(
    buffer.buffer,
    buffer.byteOffset,
    buffer.length / 2,
  );
  return calculateRMS(samples);
}

/**
 * Detect speech start from an RMS level reading.
 *
 * State machine:
 *  - When RMS rises above threshold, mark the start time.
 *  - When RMS stays above threshold for >= minSpeechMs, return true (speech detected).
 *  - When RMS drops below threshold, reset.
 *
 * Returns true when a speech_start event is detected.
 */
export function detectSpeechStart(
  rmsLevel: number,
  state: VADState,
  config: VADConfig,
  now: number,
): boolean {
  // Maintain sliding window of recent RMS values
  state.rmsHistory.push(rmsLevel);
  if (state.rmsHistory.length > MAX_HISTORY) {
    state.rmsHistory.shift();
  }

  const isAboveThreshold = rmsLevel >= config.rmsThreshold;

  if (isAboveThreshold) {
    if (!state.isSpeaking) {
      // Speech just started
      state.isSpeaking = true;
      state.speechStartTime = now;
    }

    // Check if speech has persisted long enough
    if (
      state.speechStartTime !== null &&
      now - state.speechStartTime >= config.minSpeechMs
    ) {
      return true;
    }
  } else {
    // Below threshold — reset
    state.isSpeaking = false;
    state.speechStartTime = null;
  }

  return false;
}
