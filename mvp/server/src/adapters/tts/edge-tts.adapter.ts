/**
 * Edge TTS Adapter — Microsoft Edge Neural TTS (streaming)
 *
 * Free, no API key required. Uses Microsoft's online TTS service
 * via the msedge-tts npm package.
 *
 * Voice: en-US-AriaNeural (default)
 * Format: MP3 (browser-native, widely supported)
 * TTFB: ~100-200ms
 */

import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { TTSProvider, TTSConfig } from "../types.js";

export class EdgeTTSAdapter implements TTSProvider {
  name = "edge-tts";

  /**
   * Synthesize text to complete audio buffer (MP3)
   */
  async synthesize(text: string, _config: TTSConfig): Promise<Buffer> {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(
      "en-US-AriaNeural",
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
    );

    return new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      const { audioStream } = tts.toStream(text);
      audioStream.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
      audioStream.on("end", () => resolve(Buffer.concat(chunks)));
      audioStream.on("error", reject);
      audioStream.resume(); // Explicitly start flowing mode
    });
  }

  /**
   * Stream audio chunks as they're generated (true streaming via queue)
   */
  async *stream(text: string, _config: TTSConfig): AsyncGenerator<Buffer> {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(
      "en-US-AriaNeural",
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
    );

    const { audioStream: readable } = tts.toStream(text);

    // Queue-based async iterator wrapping Node.js Readable events
    const queue: Buffer[] = [];
    let resolve: (() => void) | null = null;
    let done = false;
    let error: Error | null = null;

    readable.on("data", (chunk: Buffer) => {
      queue.push(Buffer.from(chunk));
      if (resolve) {
        resolve();
        resolve = null;
      }
    });
    readable.on("end", () => {
      done = true;
      if (resolve) { resolve(); resolve = null; }
    });
    readable.on("error", (err) => {
      error = err;
      done = true;
      if (resolve) { resolve(); resolve = null; }
    });

    readable.resume(); // Explicitly start flowing mode

    while (!done || queue.length > 0) {
      if (queue.length > 0) {
        yield queue.shift()!;
      } else if (error) {
        throw error;
      } else if (!done) {
        await new Promise<void>((r) => { resolve = r; });
      } else {
        break;
      }
    }
  }
}
