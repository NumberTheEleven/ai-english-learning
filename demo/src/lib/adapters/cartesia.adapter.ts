import type { TTSConfig, TTSStreamCallback, TTSResult } from "./types";

const CARTESIA_API_URL = "https://api.cartesia.ai/tts/bytes";
const DEFAULT_VOICE_ID = "47c38ca4-5f35-497b-b1a3-415245fb35e1"; // Daniel - Modern Assistant (clear, crisp male voice)
const DEFAULT_MODEL = "sonic-3.5";

export class CartesiaAdapter {
  private apiKey: string;
  private config: TTSConfig;
  private abortController: AbortController | null = null;

  constructor(config?: TTSConfig & { apiKey?: string }) {
    this.apiKey = config?.apiKey
      ?? (typeof process !== "undefined" ? process.env.NEXT_PUBLIC_CARTESIA_API_KEY : undefined)
      ?? "";
    this.config = {
      voiceId: config?.voiceId ?? DEFAULT_VOICE_ID,
      speed: config?.speed ?? "normal",
      language: config?.language ?? "en",
      sampleRate: config?.sampleRate ?? 24000,
    };
  }

  async synthesize(text: string): Promise<TTSResult> {
    this.abortController = new AbortController();

    const speedMap: Record<string, number> = {
      slowest: 0.6,
      slow: 0.8,
      normal: 1.0,
      fast: 1.2,
      fastest: 1.5,
    };

    const response = await fetch(CARTESIA_API_URL, {
      method: "POST",
      headers: {
        "Cartesia-Version": "2026-03-01",
        "Content-Type": "application/json",
        "X-API-Key": this.apiKey,
      },
      body: JSON.stringify({
        model_id: DEFAULT_MODEL,
        transcript: text,
        voice: {
          mode: "id",
          id: this.config.voiceId,
        },
        output_format: {
          container: "raw",
          sample_rate: this.config.sampleRate,
          encoding: "pcm_s16le",
        },
        language: this.config.language,
        speed: speedMap[this.config.speed ?? "normal"] ?? 1.0,
      }),
      signal: this.abortController.signal,
    });

    if (!response.ok) {
      throw new Error(`Cartesia TTS error: ${response.status} ${response.statusText}`);
    }

    const audioData = await response.arrayBuffer();

    // Duration estimation: 16-bit mono PCM at sampleRate
    const duration = audioData.byteLength / (2 * (this.config.sampleRate ?? 24000));

    return {
      audioData,
      duration,
      format: "pcm_s16le",
    };
  }

  async *stream(text: string): AsyncGenerator<ArrayBuffer> {
    this.abortController = new AbortController();

    const speedMap: Record<string, number> = {
      slowest: 0.6,
      slow: 0.8,
      normal: 1.0,
      fast: 1.2,
      fastest: 1.5,
    };

    const response = await fetch(CARTESIA_API_URL, {
      method: "POST",
      headers: {
        "Cartesia-Version": "2026-03-01",
        "Content-Type": "application/json",
        "X-API-Key": this.apiKey,
      },
      body: JSON.stringify({
        model_id: DEFAULT_MODEL,
        transcript: text,
        voice: {
          mode: "id",
          id: this.config.voiceId,
        },
        output_format: {
          container: "raw",
          sample_rate: this.config.sampleRate,
          encoding: "pcm_s16le",
        },
        language: this.config.language,
        speed: speedMap[this.config.speed ?? "normal"] ?? 1.0,
      }),
      signal: this.abortController.signal,
    });

    if (!response.ok) {
      throw new Error(`Cartesia TTS error: ${response.status} ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error("No response body from Cartesia");
    }

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      yield value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength);
    }
  }

  cancel(): void {
    this.abortController?.abort();
    this.abortController = null;
  }
}
