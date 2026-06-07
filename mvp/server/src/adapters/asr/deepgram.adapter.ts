import { ASRProvider, ASRConfig, ASRTranscript, WordConfidence } from "../types.js";
import WebSocket from "ws";

/**
 * Deepgram Adapter — Nova-3 ASR (WebSocket streaming)
 */

export class DeepgramAdapter implements ASRProvider {
  name = "deepgram";
  private ws: WebSocket | null = null;
  private callback: ((transcript: ASRTranscript) => void) | null = null;
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.DEEPGRAM_API_KEY || "";
    if (!this.apiKey) {
      throw new Error("DEEPGRAM_API_KEY not set");
    }
  }

  async startSession(config: ASRConfig): Promise<void> {
    const url = new URL("wss://api.deepgram.com/v1/listen");
    url.searchParams.set("model", "nova-3");
    url.searchParams.set("language", config.language);
    url.searchParams.set("encoding", "linear16");
    url.searchParams.set("sample_rate", config.sampleRate.toString());
    url.searchParams.set("interim_results", config.interimResults.toString());
    url.searchParams.set("punctuate", "true");
    url.searchParams.set("words", "true");
    if (config.endpointing != null) {
      url.searchParams.set("endpointing", config.endpointing.toString());
    }

    this.ws = new WebSocket(url.toString(), {
      headers: {
        Authorization: `Token ${this.apiKey}`,
      },
    });

    return new Promise((resolve, reject) => {
      this.ws!.on("open", () => {
        console.log("[deepgram] WebSocket connected");
        resolve();
      });

      this.ws!.on("error", (err) => {
        console.error("[deepgram] WebSocket error:", err);
        reject(err);
      });

      this.ws!.on("message", (data) => {
        const result = JSON.parse(data.toString());
        if (result.type === "Results" && result.channel) {
          const alternative = result.channel.alternatives[0];
          if (alternative && alternative.transcript) {
            // Parse per-word confidence when available (finalized results only)
            let words: WordConfidence[] | undefined;
            if (result.is_final && alternative.words && Array.isArray(alternative.words)) {
              words = alternative.words.map((w: any) => ({
                word: String(w.punctuated_word ?? w.word ?? ""),
                confidence: Number(w.confidence ?? 0),
                startMs: w.start != null ? Math.round(w.start * 1000) : undefined,
                endMs: w.end != null ? Math.round(w.end * 1000) : undefined,
              }));
            }

            this.callback?.({
              text: alternative.transcript,
              isFinal: result.is_final,
              confidence: alternative.confidence || 0,
              timestamp: Date.now(),
              words,
            });
          }
        }
      });

      this.ws!.on("close", () => {
        console.log("[deepgram] WebSocket closed");
      });
    });
  }

  sendAudio(audioChunk: Buffer): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(audioChunk);
    }
  }

  onTranscript(callback: (transcript: ASRTranscript) => void): void {
    this.callback = callback;
  }

  async endSession(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close();
      this.ws = null;
    }
  }
}
