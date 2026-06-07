import { TTSProvider, TTSConfig } from "../types.js";

/**
 * Cartesia Adapter — Sonic 3.5 TTS (streaming)
 * TTFB ~40ms
 */

export class CartesiaAdapter implements TTSProvider {
  name = "cartesia";
  private apiKey: string;
  private baseUrl = "https://api.cartesia.ai";

  constructor() {
    this.apiKey = process.env.CARTESIA_API_KEY || "";
    if (!this.apiKey) {
      throw new Error("CARTESIA_API_KEY not set");
    }
  }

  async synthesize(text: string, config: TTSConfig): Promise<Buffer> {
    const response = await fetch(`${this.baseUrl}/tts/bytes`, {
      method: "POST",
      headers: {
        "Cartesia-Version": "2025-04-16",
        "X-API-Key": this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model_id: "sonic-3.5",
        transcript: text,
        voice: {
          mode: "id",
          id: config.voice,
        },
        output_format: {
          container: "raw",
          encoding: "pcm_s16le",
          sample_rate: config.sampleRate,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Cartesia API error: ${response.status} ${response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  async *stream(text: string, config: TTSConfig): AsyncGenerator<Buffer> {
    const response = await fetch(`${this.baseUrl}/tts/bytes`, {
      method: "POST",
      headers: {
        "Cartesia-Version": "2025-04-16",
        "X-API-Key": this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model_id: "sonic-3.5",
        transcript: text,
        voice: {
          mode: "id",
          id: config.voice,
        },
        output_format: {
          container: "raw",
          encoding: "pcm_s16le",
          sample_rate: config.sampleRate,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Cartesia API error: ${response.status} ${response.statusText}`);
    }

    if (!response.body) {
      throw new Error("No response body");
    }

    const reader = response.body.getReader();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        yield Buffer.from(value);
      }
    } finally {
      reader.releaseLock();
    }
  }
}
