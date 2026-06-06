/**
 * Audio processing utilities for the voice pipeline.
 * Handles PCM format conversion, resampling, and audio level detection.
 */

const TARGET_SAMPLE_RATE = 16_000; // 16kHz required by Deepgram

/**
 * Convert Float32Array audio samples to Int16Array PCM.
 */
export function float32ToInt16PCM(float32Array: Float32Array): Int16Array {
  const int16 = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const sample = Math.max(-1, Math.min(1, float32Array[i]));
    int16[i] = sample < 0 ? sample * 32768 : sample * 32767;
  }
  return int16;
}

/**
 * Convert Int16Array PCM to base64 string (for Deepgram WebSocket).
 */
export function int16ToBase64(int16Array: Int16Array): string {
  const uint8 = new Uint8Array(int16Array.buffer);
  let binary = "";
  for (let i = 0; i < uint8.length; i++) {
    binary += String.fromCharCode(uint8[i]);
  }
  return btoa(binary);
}

/**
 * Detect audio level (RMS) from Float32Array samples.
 * Returns a value between 0 and 1.
 */
export function detectAudioLevel(samples: Float32Array): number {
  let sumSquares = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSquares += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sumSquares / samples.length);
  return Math.min(1, rms * 5); // amplify for better visualization
}

/**
 * Check if audio buffer contains actual speech vs silence.
 * Returns true if the RMS exceeds the threshold.
 */
export function hasSpeech(samples: Float32Array, threshold = 0.01): boolean {
  return detectAudioLevel(samples) > threshold;
}

/**
 * Resample Float32Array audio from sourceSampleRate to targetSampleRate.
 */
export function resample(
  samples: Float32Array,
  sourceSampleRate: number,
  targetSampleRate: number = TARGET_SAMPLE_RATE
): Float32Array {
  if (sourceSampleRate === targetSampleRate) return samples;

  const ratio = sourceSampleRate / targetSampleRate;
  const newLength = Math.round(samples.length / ratio);
  const result = new Float32Array(newLength);

  for (let i = 0; i < newLength; i++) {
    const srcIndex = i * ratio;
    const srcFloor = Math.floor(srcIndex);
    const srcCeil = Math.min(srcFloor + 1, samples.length - 1);
    const fraction = srcIndex - srcFloor;
    result[i] = samples[srcFloor] * (1 - fraction) + samples[srcCeil] * fraction;
  }

  return result;
}

/**
 * Concatenate multiple Float32Arrays into one.
 */
export function concatAudioBuffers(buffers: Float32Array[]): Float32Array {
  const totalLength = buffers.reduce((sum, buf) => sum + buf.length, 0);
  const result = new Float32Array(totalLength);
  let offset = 0;
  for (const buf of buffers) {
    result.set(buf, offset);
    offset += buf.length;
  }
  return result;
}
