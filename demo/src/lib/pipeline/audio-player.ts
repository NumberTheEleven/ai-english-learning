/**
 * Chunked audio playback manager.
 * Receives audio chunks from TTS streaming and plays them sequentially.
 */

type AudioPlaybackCallback = (status: "playing" | "paused" | "ended") => void;

export class AudioPlayer {
  private audioContext: AudioContext | null = null;
  private nextPlayTime = 0;
  private isPlaying = false;
  private isCancelled = false;
  private callback: AudioPlaybackCallback | null = null;

  constructor(callback?: AudioPlaybackCallback) {
    this.callback = callback ?? null;
  }

  private ensureContext(): AudioContext {
    if (!this.audioContext) {
      this.audioContext = new AudioContext({ sampleRate: 24_000 });
      this.nextPlayTime = this.audioContext.currentTime;
    }
    return this.audioContext;
  }

  /**
   * Schedule an audio chunk for playback. Chunks are played in order
   * with no gaps using AudioContext scheduling.
   */
  async playChunk(base64Audio: string): Promise<void> {
    if (this.isCancelled) return;

    const ctx = this.ensureContext();
    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    // Decode base64 → ArrayBuffer → AudioBuffer
    const binary = atob(base64Audio);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    let audioBuffer: AudioBuffer;
    try {
      audioBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
    } catch {
      // Skip corrupted chunk
      return;
    }

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    // Schedule with overlap prevention
    const startTime = Math.max(ctx.currentTime, this.nextPlayTime);
    source.start(startTime);
    this.nextPlayTime = startTime + audioBuffer.duration;

    if (!this.isPlaying) {
      this.isPlaying = true;
      this.callback?.("playing");
    }

    // Check completion after the chunk's duration
    source.onended = () => {
      // If no more chunks are scheduled and currentTime passed nextPlayTime
      setTimeout(() => {
        if (!this.isCancelled && ctx.currentTime >= this.nextPlayTime - 0.05) {
          this.isPlaying = false;
          this.callback?.("ended");
        }
      }, 100);
    };
  }

  /**
   * Cancel all scheduled playback immediately.
   */
  cancel(): void {
    this.isCancelled = true;
    this.isPlaying = false;
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    this.callback?.("ended");
  }

  /**
   * Reset the player for a new playback session.
   */
  reset(): void {
    this.cancel();
    this.isCancelled = false;
    this.nextPlayTime = 0;
  }
}
