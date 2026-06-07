/**
 * TTS Bridge
 * Bridges text → TTS → audio chunks → WebSocket push to client
 */

import { TTSProvider, TTSConfig } from "../adapters/types.js";
import { WebSocketManager } from "../ws/ws-manager.js";
import { createTTSStreamMessage } from "../ws/protocol.js";
import { encodeAudioChunk, DEFAULT_DOWNSTREAM_FORMAT } from "../ws/audio-transport.js";
import { getProviderFactory } from "../adapters/factory.js";

export interface TTSBridgeConfig {
  sessionId: number;
  voice?: string;
}

export interface PlaybackResult {
  heardSentences: string[];
  unheardSentences: string[];
  progressRatio: number;
  wasInterrupted: boolean;
}

/**
 * TTS Bridge — one instance per session
 * Converts text to speech and streams audio chunks to client via WebSocket.
 * Supports interruption: can stop streaming mid-way when barge_in is received.
 */
export class TTSBridge {
  private sessionId: number;
  private tts: TTSProvider;
  private wsManager: WebSocketManager;

  private isInterrupted = false;
  private isSpeaking = false;

  // Track playback progress for interruption strategy
  private totalChunks = 0;
  private sentChunks = 0;

  constructor(config: TTSBridgeConfig, wsManager: WebSocketManager) {
    this.sessionId = config.sessionId;
    this.tts = getProviderFactory().getTTS();
    this.wsManager = wsManager;
  }

  /**
   * Stream TTS audio for given text
   * Splits text into sentences for sentence-by-sentence streaming
   */
  async speak(text: string): Promise<PlaybackResult> {
    this.isInterrupted = false;
    this.isSpeaking = true;
    this.sentChunks = 0;

    const config: TTSConfig = {
      voice: "en-US-AriaNeural",
      sampleRate: DEFAULT_DOWNSTREAM_FORMAT.sampleRate,
      format: "pcm",
    };

    const sentences = this.splitSentences(text);
    this.totalChunks = sentences.length;

    const heardSentences: string[] = [];
    const unheardSentences: string[] = [];
    let wasInterrupted = false;

    console.log(`[tts-bridge] Speaking ${sentences.length} sentences for session ${this.sessionId}`);

    for (let i = 0; i < sentences.length; i++) {
      if (this.isInterrupted) {
        wasInterrupted = true;
        while (i < sentences.length) {
          unheardSentences.push(sentences[i]);
          i++;
        }
        break;
      }

      const isLast = i === sentences.length - 1;

      try {
        let sentenceInterrupted = false;
        for await (const audioChunk of this.tts.stream(sentences[i], config)) {
          if (this.isInterrupted) {
            sentenceInterrupted = true;
            wasInterrupted = true;
            break;
          }

          this.sentChunks++;
          this.wsManager.sendToSession(
            this.sessionId,
            createTTSStreamMessage(audioChunk, this.sentChunks, isLast)
          );
        }

        if (sentenceInterrupted) {
          unheardSentences.push(sentences[i]);
          for (let j = i + 1; j < sentences.length; j++) {
            unheardSentences.push(sentences[j]);
          }
          break;
        }

        heardSentences.push(sentences[i]);
      } catch (err) {
        console.error(`[tts-bridge] Error streaming sentence ${i}:`, err);
        unheardSentences.push(sentences[i]);
        for (let j = i + 1; j < sentences.length; j++) {
          unheardSentences.push(sentences[j]);
        }
        break;
      }
    }

    this.isSpeaking = false;

    const totalSentences = heardSentences.length + unheardSentences.length;
    const progressRatio = totalSentences > 0 ? heardSentences.length / totalSentences : 0;

    return {
      heardSentences,
      unheardSentences,
      progressRatio,
      wasInterrupted,
    };
  }

  /**
   * Interrupt TTS playback
   * Returns the interruption strategy used
   */
  interrupt(progressRatio?: number): "immediate" | "wait" | "finish" {
    const ratio = progressRatio ?? (this.totalChunks > 0 ? this.sentChunks / this.totalChunks : 0);

    if (ratio < 0.3) {
      // <30% spoken: stop immediately
      this.isInterrupted = true;
      console.log(`[tts-bridge] Interrupt: immediate (${(ratio * 100).toFixed(0)}% spoken)`);
      return "immediate";
    } else if (ratio < 0.7) {
      // 30-70%: wait 300ms then stop
      setTimeout(() => {
        this.isInterrupted = true;
      }, 300);
      console.log(`[tts-bridge] Interrupt: wait 300ms (${(ratio * 100).toFixed(0)}% spoken)`);
      return "wait";
    } else {
      // >70%: finish current sentence
      console.log(`[tts-bridge] Interrupt: finish (${(ratio * 100).toFixed(0)}% spoken)`);
      return "finish";
    }
  }

  /**
   * Split text into sentences for sentence-by-sentence TTS
   */
  private splitSentences(text: string): string[] {
    return text
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }

  /**
   * Check if currently speaking
   */
  get speaking(): boolean {
    return this.isSpeaking;
  }

  /**
   * Get playback progress ratio (0-1)
   */
  get progressRatio(): number {
    return this.totalChunks > 0 ? this.sentChunks / this.totalChunks : 0;
  }
}
