import type { ASRConfig, ASRResult, ASRStreamCallback } from "./types";

const DEFAULT_ENCODING = "linear16";
const DEFAULT_SAMPLE_RATE = 16000;
const DEEPGRAM_API_URL = "wss://api.deepgram.com/v1/listen";

export class DeepgramAdapter {
  private ws: WebSocket | null = null;
  private apiKey: string;
  private config: ASRConfig;

  constructor(config?: ASRConfig & { apiKey?: string }) {
    this.apiKey = config?.apiKey
      ?? (typeof process !== "undefined" ? process.env.NEXT_PUBLIC_DEEPGRAM_API_KEY : undefined)
      ?? "";
    this.config = {
      language: config?.language ?? "en-US",
      model: config?.model ?? "nova-3",
      interimResults: config?.interimResults ?? true,
      encoding: config?.encoding ?? DEFAULT_ENCODING,
      sampleRate: config?.sampleRate ?? DEFAULT_SAMPLE_RATE,
    };
  }

  connect(callbacks: ASRStreamCallback): void {
    const params = new URLSearchParams({
      encoding: this.config.encoding!,
      sample_rate: String(this.config.sampleRate),
      language: this.config.language!,
      model: this.config.model!,
      interim_results: String(this.config.interimResults),
      smart_format: "true",
      punctuate: "true",
    });

    const url = `${DEEPGRAM_API_URL}?${params.toString()}`;
    console.log("[Deepgram] Connecting to:", url.replace(this.apiKey, "***"));

    this.ws = new WebSocket(url, ["token", this.apiKey]);

    this.ws.onopen = () => {
      console.log("[Deepgram] WebSocket connected");
    };

    this.ws.onmessage = (event: MessageEvent) => {
      try {
        const response = JSON.parse(event.data as string);
        const channel = response.channel;
        const alternatives = channel?.alternatives?.[0];

        if (!alternatives) return;

        const result: ASRResult = {
          transcript: alternatives.transcript ?? "",
          isFinal: response.is_final ?? false,
          confidence: alternatives.confidence ?? 0,
          words: alternatives.words?.map((w: Record<string, unknown>) => ({
            word: w.word as string,
            start: w.start as number,
            end: w.end as number,
            confidence: w.confidence as number,
          })),
        };

        if (result.isFinal && callbacks.onFinalTranscript) {
          callbacks.onFinalTranscript(result.transcript);
        } else if (!result.isFinal && callbacks.onInterimTranscript) {
          callbacks.onInterimTranscript(result.transcript);
        }
      } catch {
        // Ignore parse errors on keepalive messages
      }
    };

    this.ws.onerror = (_event: Event) => {
      const msg = "Deepgram WebSocket error — check console for details";
      console.error("[Deepgram] WebSocket error:", _event);
      callbacks.onError?.(new Error(msg));
    };

    this.ws.onclose = (event: CloseEvent) => {
      console.log("[Deepgram] WebSocket closed — code:", event.code, "reason:", event.reason, "wasClean:", event.wasClean);
      this.ws = null;
      if (event.code !== 1000 && event.code !== 1005) {
        callbacks.onError?.(new Error(`Deepgram connection closed: ${event.code} ${event.reason}`));
      }
    };
  }

  sendAudio(audioData: ArrayBuffer): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(audioData);
    }
  }

  sendFinal(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      // Send a zero-byte message to signal end of stream
      this.ws.send(new ArrayBuffer(0));
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
