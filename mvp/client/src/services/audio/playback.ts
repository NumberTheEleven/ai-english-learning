type PlaybackStatusCallback = (status: "playing" | "ended" | "interrupted") => void;

export class TTSPlayback {
  private audioContext: AudioContext | null = null;
  private nextPlayTime = 0;
  private onStatusChange: PlaybackStatusCallback | null = null;
  private isPlaying = false;

  async init(): Promise<void> {
    this.audioContext = new AudioContext({ sampleRate: 24000 });
    this.nextPlayTime = 0;
  }

  enqueue(base64PCM: string, isLast: boolean): void {
    if (!this.audioContext) return;

    if (!this.isPlaying) {
      this.isPlaying = true;
      this.onStatusChange?.("playing");
    }

    const pcmData = this.base64ToInt16(base64PCM);
    const audioBuffer = this.int16ToAudioBuffer(pcmData, this.audioContext);
    this.schedulePlay(audioBuffer);

    if (isLast) {
      const finalEndTime = this.nextPlayTime;
      setTimeout(() => {
        if (this.audioContext && this.audioContext.currentTime >= finalEndTime - 0.1) {
          this.isPlaying = false;
          this.nextPlayTime = 0;
          this.onStatusChange?.("ended");
        }
      }, (audioBuffer.duration * 1000) + 100);
    }
  }

  interrupt(): void {
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    this.isPlaying = false;
    this.nextPlayTime = 0;
    this.onStatusChange?.("interrupted");
    this.init();
  }

  setStatusCallback(cb: PlaybackStatusCallback): void {
    this.onStatusChange = cb;
  }

  get playing(): boolean {
    return this.isPlaying;
  }

  destroy(): void {
    this.audioContext?.close();
    this.audioContext = null;
    this.isPlaying = false;
  }

  private schedulePlay(audioBuffer: AudioBuffer): void {
    if (!this.audioContext) return;

    const now = this.audioContext.currentTime;
    const startTime = Math.max(now, this.nextPlayTime);
    const source = this.audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.audioContext.destination);
    source.start(startTime);
    this.nextPlayTime = startTime + audioBuffer.duration;
  }

  private base64ToInt16(base64: string): Int16Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Int16Array(bytes.buffer);
  }

  private int16ToAudioBuffer(pcm: Int16Array, ctx: AudioContext): AudioBuffer {
    const buffer = ctx.createBuffer(1, pcm.length, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) {
      channel[i] = pcm[i] / 32768;
    }
    return buffer;
  }
}
