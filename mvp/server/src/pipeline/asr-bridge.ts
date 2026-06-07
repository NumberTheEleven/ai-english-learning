/**
 * ASR Bridge
 * Bridges client audio → ASR Provider → transcript events → WebSocket push to client
 */

import { ASRProvider, ASRConfig, ASRTranscript, EnrichedTranscript } from "../adapters/types.js";
import { WebSocketManager } from "../ws/ws-manager.js";
import { createTranscriptMessage } from "../ws/protocol.js";
import { AudioBufferAccumulator, DEFAULT_UPSTREAM_FORMAT, decodeAudioChunk } from "../ws/audio-transport.js";
import { buildEnrichedTranscript } from "./enriched-transcript.js";

export interface ASRBridgeConfig {
  sessionId: number;
  language?: string;
}

/**
 * ASR Bridge — one instance per session
 * Receives audio chunks from client via WebSocket, forwards to ASR Provider,
 * and pushes transcript events back to client.
 *
 * After ≥2000ms silence, fires `onFinalizedText` callback with an EnrichedTranscript
 * containing per-word confidence data.
 */
export class ASRBridge {
  private sessionId: number;
  private asr: ASRProvider;
  private wsManager: WebSocketManager;
  private isRunning = false;

  // Finalized transcript accumulation (chunks, not plain text)
  private finalizedChunks: ASRTranscript[] = [];
  private finalizedCallback: ((transcript: EnrichedTranscript) => void) | null = null;
  private finalizedTimer: NodeJS.Timeout | null = null;

  // Audio buffer accumulation for pronunciation evaluation
  private audioChunks: Buffer[] = [];

  // Whether a finalized callback has been fired and pipeline hasn't completed yet
  private _pending = false;

  // Pause detection for finalized text
  private readonly FINALIZED_PAUSE_MS = 2000; // Chain window for mid-sentence pause merge

  constructor(config: ASRBridgeConfig, wsManager: WebSocketManager, asrProvider: ASRProvider) {
    this.sessionId = config.sessionId;
    this.asr = asrProvider;
    this.wsManager = wsManager;
  }

  /** Whether a finalized callback is in-flight (pipeline hasn't completed yet) */
  get isPending(): boolean {
    return this._pending;
  }

  /**
   * Start ASR session
   */
  async start(): Promise<void> {
    const config: ASRConfig = {
      sampleRate: DEFAULT_UPSTREAM_FORMAT.sampleRate,
      language: "multi", // Multilingual mode for Chinese-English code-switching
      interimResults: true,
      endpointing: 100, // Deepgram recommended for code-switching
    };

    await this.asr.startSession(config);

    this.asr.onTranscript((transcript) => {
      this.handleTranscript(transcript);
    });

    this.isRunning = true;
    console.log(`[asr-bridge] Started for session ${this.sessionId}`);
  }

  /**
   * Send audio chunk to ASR
   */
  sendAudio(base64Audio: string): void {
    if (!this.isRunning) return;

    // New audio during pending submission → cancel previous submission, merge
    if (this._pending) {
      console.log(`[asr-bridge] New audio during pending — merging with previous chunks`);
      this._pending = false;
    }

    const audioBuffer = decodeAudioChunk(base64Audio);
    this.asr.sendAudio(audioBuffer);

    // Accumulate audio for pronunciation evaluation
    this.audioChunks.push(audioBuffer);

    // Reset finalized timer on new audio
    this.resetFinalizedTimer();
  }

  /**
   * Handle transcript from Deepgram
   */
  private handleTranscript(transcript: ASRTranscript): void {
    if (!transcript.text.trim()) return;

    // Push transcript to client (interim display — no change to client protocol)
    this.wsManager.sendToSession(
      this.sessionId,
      createTranscriptMessage(transcript.text, transcript.isFinal, transcript.confidence, "user")
    );

    if (transcript.isFinal) {
      // Accumulate finalized chunk (with per-word confidence)
      this.finalizedChunks.push(transcript);

      // Start/reset finalized pause timer
      this.resetFinalizedTimer();
    }
  }

  /**
   * Reset finalized text detection timer.
   * When no new final transcript for the chain window duration, build EnrichedTranscript and fire callback.
   */
  private resetFinalizedTimer(): void {
    if (this.finalizedTimer) {
      clearTimeout(this.finalizedTimer);
    }

    if (this.finalizedChunks.length === 0) return;

    this.finalizedTimer = setTimeout(() => {
      if (this.finalizedChunks.length > 0 && this.finalizedCallback) {
        const enriched = buildEnrichedTranscript(this.finalizedChunks);
        console.log(
          `[asr-bridge] Finalized (≥${this.FINALIZED_PAUSE_MS}ms pause): ` +
          `"${enriched.text.slice(0, 80)}${enriched.text.length > 80 ? "..." : ""}" ` +
          `(confidence: ${enriched.overallConfidence.toFixed(2)}, ` +
          `${enriched.mediumConfidenceWords.length} medium-conf words)`
        );
        // Attach accumulated audio for pronunciation evaluation
        // Keep audioChunks for potential merge — cleared only in notifyComplete()
        if (this.audioChunks.length > 0) {
          enriched.audioBuffer = Buffer.concat(this.audioChunks);
        }
        this._pending = true;
        this.finalizedCallback(enriched);
      }
      // Keep chunks for potential merge if user resumes speaking before pipeline completes
    }, this.FINALIZED_PAUSE_MS);
  }

  /**
   * Register callback for finalized text (chain window timeout).
   * This triggers the main line pipeline.
   *
   * Callback receives an EnrichedTranscript with per-word confidence data.
   */
  onFinalizedText(callback: (transcript: EnrichedTranscript) => void): void {
    this.finalizedCallback = callback;
  }

  /**
   * Notify that the pipeline has finished processing the current submission.
   * Clears accumulated chunks and resets pending state.
   */
  notifyComplete(): void {
    this._pending = false;
    this.finalizedChunks = [];
    this.audioChunks = [];
  }

  /**
   * Stop ASR session
   */
  async stop(): Promise<void> {
    this.isRunning = false;

    if (this.finalizedTimer) {
      clearTimeout(this.finalizedTimer);
      this.finalizedTimer = null;
    }

    this.notifyComplete();
    await this.asr.endSession();
    console.log(`[asr-bridge] Stopped for session ${this.sessionId}`);
  }

  /**
   * Check if ASR is running
   */
  get running(): boolean {
    return this.isRunning;
  }
}

