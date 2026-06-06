import { CartesiaAdapter } from "@/lib/adapters/cartesia.adapter";
import type { TTSConfig } from "@/lib/adapters/types";

const DEFAULT_SAMPLE_RATE = 24000;

export type TTSPlaybackState = "idle" | "loading" | "playing" | "ended" | "cancelled";

export interface TTSStreamCallbacks {
  onStateChange?: (state: TTSPlaybackState) => void;
  onError?: (error: Error) => void;
}

export class TTSStream {
  private cartesia: CartesiaAdapter;
  private audioContext: AudioContext | null = null;
  private state: TTSPlaybackState = "idle";
  private abortController: AbortController | null = null;
  private scheduledSources: AudioBufferSourceNode[] = [];
  private nextPlayTime = 0;
  private callbacks: TTSStreamCallbacks;

  constructor(config?: TTSConfig & { apiKey?: string }, callbacks?: TTSStreamCallbacks) {
    this.cartesia = new CartesiaAdapter(config);
    this.callbacks = callbacks ?? {};
  }

  get currentState(): TTSPlaybackState {
    return this.state;
  }

  async speak(text: string): Promise<void> {
    if (this.state === "playing") {
      this.cancel();
    }

    this.abortController = new AbortController();
    this.scheduledSources = [];
    this.state = "loading";
    this.callbacks.onStateChange?.("loading");

    try {
      const ctx = this.ensureAudioContext();
      this.nextPlayTime = ctx.currentTime + 0.05; // Small buffer for scheduling

      const stream = this.cartesia.stream(text);

      for await (const chunk of stream) {
        if ((this.state as string) === "cancelled") break;

        const audioBuffer = this.pcmToAudioBuffer(chunk, ctx);
        if (!audioBuffer) continue;

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);

        const startTime = Math.max(ctx.currentTime, this.nextPlayTime);
        source.start(startTime);
        this.nextPlayTime = startTime + audioBuffer.duration;

        this.scheduledSources.push(source);

        if (this.state === "loading") {
          this.state = "playing";
          this.callbacks.onStateChange?.("playing");
        }
      }

      // Wait for all scheduled audio to finish
      if ((this.state as string) === "playing") {
        const totalDuration = this.nextPlayTime - ctx.currentTime;
        await new Promise<void>((resolve) => {
          setTimeout(resolve, Math.max(0, totalDuration * 1000) + 200);
        });

        if ((this.state as string) !== "cancelled") {
          this.state = "ended";
          this.callbacks.onStateChange?.("ended");
        }
      }
    } catch (err) {
      if ((this.state as string) !== "cancelled") {
        const error = err instanceof Error ? err : new Error("TTS streaming failed");
        this.state = "idle";
        this.callbacks.onError?.(error);
        throw error;
      }
    }
  }

  cancel(): void {
    this.state = "cancelled";
    this.cartesia.cancel();

    // Stop all scheduled audio sources
    for (const source of this.scheduledSources) {
      try { source.stop(); } catch { /* already stopped */ }
    }
    this.scheduledSources = [];

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    this.callbacks.onStateChange?.("cancelled");
  }

  reset(): void {
    this.cancel();
    this.state = "idle";
    this.nextPlayTime = 0;
    this.callbacks.onStateChange?.("idle");
  }

  private ensureAudioContext(): AudioContext {
    if (!this.audioContext || this.audioContext.state === "closed") {
      this.audioContext = new AudioContext({ sampleRate: DEFAULT_SAMPLE_RATE });
    }
    if (this.audioContext.state === "suspended") {
      this.audioContext.resume();
    }
    return this.audioContext;
  }

  /**
   * Convert PCM s16le ArrayBuffer to AudioBuffer.
   */
  private pcmToAudioBuffer(pcmData: ArrayBuffer, ctx: AudioContext): AudioBuffer | null {
    if (pcmData.byteLength === 0) return null;

    const int16 = new Int16Array(pcmData);
    const sampleCount = int16.length;
    const audioBuffer = ctx.createBuffer(1, sampleCount, DEFAULT_SAMPLE_RATE);
    const channelData = audioBuffer.getChannelData(0);

    for (let i = 0; i < sampleCount; i++) {
      channelData[i] = int16[i] / 32768;
    }

    return audioBuffer;
  }
}
