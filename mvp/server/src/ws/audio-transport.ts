/**
 * Audio Transport Layer
 * Handles PCM audio chunk encoding/decoding between client and server
 */

/**
 * Decode base64 audio chunk from client
 */
export function decodeAudioChunk(base64Data: string): Buffer {
  return Buffer.from(base64Data, "base64");
}

/**
 * Encode audio chunk to base64 for sending to client
 */
export function encodeAudioChunk(buffer: Buffer): string {
  return buffer.toString("base64");
}

/**
 * Audio format configuration
 */
export interface AudioFormat {
  sampleRate: number;   // Hz
  channels: number;     // 1 = mono
  bitDepth: number;     // 16 = PCM s16le
}

export const DEFAULT_UPSTREAM_FORMAT: AudioFormat = {
  sampleRate: 16000,    // 16kHz for ASR
  channels: 1,
  bitDepth: 16,
};

export const DEFAULT_DOWNSTREAM_FORMAT: AudioFormat = {
  sampleRate: 24000,    // 24kHz for TTS (Cartesia default)
  channels: 1,
  bitDepth: 16,
};

/**
 * Audio buffer accumulator
 * Collects small chunks into larger frames for processing
 */
export class AudioBufferAccumulator {
  private chunks: Buffer[] = [];
  private totalBytes = 0;
  private targetBytes: number;

  constructor(targetBytes: number) {
    this.targetBytes = targetBytes;
  }

  /**
   * Add audio chunk, returns true when buffer reaches target size
   */
  push(chunk: Buffer): boolean {
    this.chunks.push(chunk);
    this.totalBytes += chunk.length;
    return this.totalBytes >= this.targetBytes;
  }

  /**
   * Flush accumulated buffer
   */
  flush(): Buffer {
    const result = Buffer.concat(this.chunks);
    this.chunks = [];
    this.totalBytes = 0;
    return result;
  }

  /**
   * Reset without flushing
   */
  reset(): void {
    this.chunks = [];
    this.totalBytes = 0;
  }

  /**
   * Get current accumulated bytes
   */
  get size(): number {
    return this.totalBytes;
  }
}

/**
 * Calculate audio duration in milliseconds from PCM bytes
 */
export function pcmDurationMs(bytes: number, format: AudioFormat): number {
  const bytesPerSample = format.bitDepth / 8;
  const samples = bytes / bytesPerSample / format.channels;
  return (samples / format.sampleRate) * 1000;
}
