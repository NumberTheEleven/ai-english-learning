import { ASRProvider, ASRConfig, ASRTranscript, WordConfidence } from "../types.js";
import WebSocket from "ws";
import { randomUUID } from "crypto";
import {
  PARAFORMER_WS_ENDPOINT,
  PARAFORMER_DEFAULT_SAMPLE_RATE,
  PARAFORMER_EVENTS,
  buildRunTaskMessage,
  buildFinishTaskMessage,
} from "./paraformer.config.js";

/**
 * Paraformer Adapter — Alibaba DashScope Real-time ASR (WebSocket streaming)
 *
 * Implements the ASRProvider interface using DashScope's Paraformer real-time API.
 * Supports Chinese-English code-switching natively via paraformer-realtime-v2 model.
 *
 * Protocol flow:
 *   1. Connect WebSocket with Bearer auth
 *   2. Send run-task JSON → receive task-started
 *   3. Send audio chunks (binary PCM) → receive result-generated events
 *   4. Send finish-task JSON → receive task-finished
 *   5. Close WebSocket
 */
export class ParaformerAdapter implements ASRProvider {
  name = "paraformer";
  private ws: WebSocket | null = null;
  private callback: ((transcript: ASRTranscript) => void) | null = null;
  private apiKey: string;
  private taskId: string = "";
  private taskStarted = false;

  constructor() {
    this.apiKey = process.env.DASHSCOPE_API_KEY || "";
    if (!this.apiKey) {
      throw new Error("DASHSCOPE_API_KEY not set — required for Paraformer ASR provider");
    }
  }

  async startSession(config: ASRConfig): Promise<void> {
    this.taskId = randomUUID();
    this.taskStarted = false;

    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(PARAFORMER_WS_ENDPOINT, {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
      });

      this.ws.on("open", () => {
        console.log("[paraformer] WebSocket connected, sending run-task");

        // Send run-task to start the recognition session
        const runTaskMsg = buildRunTaskMessage(
          this.taskId,
          config.sampleRate || PARAFORMER_DEFAULT_SAMPLE_RATE,
        );
        this.ws!.send(JSON.stringify(runTaskMsg));
      });

      this.ws.on("error", (err) => {
        console.error("[paraformer] WebSocket error:", err.message);
        if (!this.taskStarted) {
          reject(new Error(`Paraformer WebSocket error: ${err.message}`));
        }
      });

      this.ws.on("message", (data) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleServerMessage(message, resolve);
        } catch (err) {
          console.warn("[paraformer] Failed to parse server message:", err);
        }
      });

      this.ws.on("close", (code, reason) => {
        console.log(`[paraformer] WebSocket closed: code=${code} reason=${reason?.toString()}`);
        this.ws = null;
        this.taskStarted = false;
      });
    });
  }

  sendAudio(audioChunk: Buffer): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.taskStarted) {
      this.ws.send(audioChunk);
    }
  }

  onTranscript(callback: (transcript: ASRTranscript) => void): void {
    this.callback = callback;
  }

  async endSession(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.taskStarted) {
      // Send finish-task to signal end of audio stream
      const finishMsg = buildFinishTaskMessage(this.taskId);
      this.ws.send(JSON.stringify(finishMsg));

      // Wait for task-finished event before closing
      return new Promise<void>((resolve) => {
        const timeout = setTimeout(() => {
          console.warn("[paraformer] Timed out waiting for task-finished, closing anyway");
          this.closeSocket();
          resolve();
        }, 5000);

        const origHandler = this.ws!.onmessage;
        this.ws!.on("message", (data) => {
          try {
            const message = JSON.parse(data.toString());
            const action = message?.header?.action ?? message?.header?.event;
            if (action === PARAFORMER_EVENTS.TASK_FINISHED) {
              clearTimeout(timeout);
              this.closeSocket();
              resolve();
            }
          } catch {
            // Ignore parse errors during shutdown
          }
        });
      });
    } else {
      this.closeSocket();
    }
  }

  // ── Private helpers ──────────────────────────────────────────────────────

  private handleServerMessage(message: any, sessionResolve: () => void): void {
    const action = message?.header?.action ?? message?.header?.event;

    switch (action) {
      case PARAFORMER_EVENTS.TASK_STARTED:
        this.taskStarted = true;
        console.log(`[paraformer] Task started: task_id=${message.header.task_id}`);
        sessionResolve();
        break;

      case PARAFORMER_EVENTS.RESULT_GENERATED:
        this.handleResultGenerated(message);
        break;

      case PARAFORMER_EVENTS.TASK_FINISHED:
        console.log("[paraformer] Task finished");
        break;

      case PARAFORMER_EVENTS.TASK_FAILED:
        const errMsg = message?.header?.error_message ?? "Unknown Paraformer error";
        console.error(`[paraformer] Task failed: ${errMsg}`);
        break;

      default:
        // Ignore unknown events (e.g., keepalive)
        break;
    }
  }

  /**
   * Parse result-generated event into ASRTranscript and fire callback.
   *
   * DashScope result-generated payload structure:
   * {
   *   payload: {
   *     output: {
   *       sentence: {
   *         text: string,
   *         begin_time: number,
   *         end_time: number,
   *         confidence: number,
   *         status: 0 | 1,  // 0 = interim, 1 = final
   *         words: [{ text, begin_time, end_time, confidence }]
   *       }
   *     }
   *   }
   * }
   */
  private handleResultGenerated(message: any): void {
    const sentence = message?.payload?.output?.sentence;
    if (!sentence || !sentence.text) return;

    const isFinal = sentence.status === 1;

    // Parse per-word confidence when available
    let words: WordConfidence[] | undefined;
    if (sentence.words && Array.isArray(sentence.words) && sentence.words.length > 0) {
      words = sentence.words.map((w: any) => ({
        word: String(w.text ?? ""),
        confidence: Number(w.confidence ?? 0),
        startMs: w.begin_time != null ? Math.round(w.begin_time) : undefined,
        endMs: w.end_time != null ? Math.round(w.end_time) : undefined,
      }));
    }

    this.callback?.({
      text: sentence.text,
      isFinal,
      confidence: sentence.confidence ?? 0,
      timestamp: Date.now(),
      words,
    });
  }

  private closeSocket(): void {
    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
        this.ws.close();
      }
      this.ws = null;
    }
    this.taskStarted = false;
  }
}
